// The test bench: an iPhone 18 Pro in a browser, for `npm run shot`, `npm run check` and the files in checks/.
//
//   const phone = await openPhone({ mode, path, live, html });
//     mode  "app" (default): the installed game, 402 x 874 points, notch 62 and home bar 34
//           "safari": a browser tab, 402 x 681 points, without these areas
//     path  "" (default) is the game from dist/, "demos/name.html" comes from the Vite dev server; "?query" may follow
//     live  true takes the game from the published page (demos stay local)
//     html  a page of your own to load at that address, so that nothing of the game runs
//   phone.page      the Playwright page, already loaded
//   phone.safeAreas true if env(safe-area-inset-*) is as on the iPhone. false in WebKit: ask this before you check
//                   that something keeps clear of the notch or the home bar
//   phone.close()   closes the phone and returns its problems, each once:
//                   errors, failed requests and requests to other servers (these are blocked)
//
// Fingers. Points are { x, y } on the screen, times are milliseconds (with their defaults):
//   phone.tap(at)
//   phone.hold(at, ms = 600)                     at least this long for the page, however busy it is
//   phone.drag(from, to, ms = 300)
//   phone.pinch(at, fromGap, toGap, ms = 300)    two fingers side by side around `at`, this far apart
//   phone.doubleTapDrag(from, to, ms = 300)      taps, touches again and drags with that finger
//
// A check is a file checks/name.mjs: `export default async function (open) { const phone = await open({ mode }); }`.
// `open` is openPhone. The runner adds --live and closes the phones. A check fails if it throws (for example
// with node:assert), takes more than a minute or one of its phones has a problem. Await every call and clear every
// timer: what still runs 5 s after the last check, a forgotten `await` or a timer not cleared, fails the run.
// `npm run check -- name` runs only the checks with `name` in their file name.
//
// PHONE_BROWSER picks the engine: chromium (default), or webkit, Safari's engine, which only GitHub has (the job `phone`
// in .github/workflows/deploy.yml). The first browser of a run says which one it is.
//
// WebKit differs from Chromium in two things, because Playwright has nothing for them there:
//   Safe areas: env(safe-area-inset-*) is 0, in app mode too. Only Chromium shows whether the notch and home bar are kept free.
//   Fingers: there is no real touch input. The page gets pointer events from a script instead, with pointer capture as a
//   browser has it, and a click after a finger that stayed on its spot. So a check can prove that the game answers these
//   events, but not that an iPhone would send them:
//     - touch-action, scrolling and pointercancel do nothing: a drag cannot scroll a list
//     - no touch, mouse, pointerover, -out, -enter or -leave events, no focus, :active or :hover
//     - events are not trusted (isTrusted false)
//     - no dblclick: Chromium sends one after two quick taps
//     - no fling: with Chromium's real touches, a tap in the second or so after a quick drag only stops the fling and
//       does not click. Here it clicks. A check in Chromium that taps after a drag has to wait.
//     - on a busy page the events arrive in bursts: down and up of a tap 0 to 2 ms apart by performance.now(), the moves
//       of a drag one after another. Only their timeStamp says when the finger did it.
//   PHONE_TOUCH=events does the same in Chromium, to try a check here.
//
// Neither way knows what an iPhone does after a long press: here it still clicks.
//
// Real Safari differs from both, as seen in a simulated iPhone 17 Pro with iOS 26.5 (scripts/iphone.mjs):
//   - A tap gets a click, and the mouse events before it, only on what Safari takes for clickable: a button, a link, a
//     field, our canvas (it can take the focus) or an element with a mouse listener of its own. A tap on anything else
//     ends with touchend, whatever listens on `window`. Here every tap clicks.
//   - A browser tab was 402 x 714 points there. The 681 here is lower, so what fits here fits there.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ENGINE = process.env.PHONE_BROWSER || "chromium";
const LIVE = "https://t-platz.github.io/dynasty-reborn/";
const FOLDER = "/dynasty-reborn/";
const SLOP = 15;   // points: a finger that moves further than this does not click, as with Chromium's real touches
const MODES = { app: { height: 874, top: 62, bottom: 34 }, safari: { height: 681, top: 0, bottom: 0 } };
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".glb": "model/gltf-binary", ".woff2": "font/woff2",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav",
};

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require("playwright");
  } catch {
    return require(join(execSync("npm root -g").toString().trim(), "playwright"));
  }
}

// Port 0 takes a free one, so that several agents can test at the same time.
async function listen(handler) {
  const server = createServer(handler);
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => new Promise(done => { server.close(done); server.closeAllConnections(); }),
  };
}

/** A server that starts with the first phone that needs it and stops with the last one. */
function shared(start) {
  let running, users = 0;
  return async () => {
    users++;
    running ??= start();
    const server = await running;
    async function release() {
      if (--users) return;
      running = undefined;
      await server.close();
    }
    return { url: server.url, release };
  };
}

/** The built game in a subfolder, as on GitHub Pages. `own` may answer a request itself and then returns true. */
export async function serveDist(own = () => false) {
  const dist = join(ROOT, "dist");
  if (!existsSync(join(dist, "index.html"))) throw new Error("dist/ is missing: run `npm run build` first");
  const server = await listen(async (request, response) => {
    if (own(request, response)) return;
    try {
      const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      const file = join(dist, path.slice(FOLDER.length) || "index.html");
      if (!path.startsWith(FOLDER) || !file.startsWith(dist + sep)) throw new Error("outside the folder");
      const body = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  return { url: server.url + FOLDER.slice(1), close: server.close };
}

const distServer = shared(() => serveDist());

const devServer = shared(async () => {
  const { createServer: createVite } = await import("vite");
  const web = await listen();
  const vite = await createVite({
    root: ROOT, appType: "mpa", logLevel: "error",
    // The page always opens a socket back to Vite. On our server it does not need a second, fixed port.
    server: { middlewareMode: true, ws: { server: web.server }, watch: null, forwardConsole: false },
    // Without this, Vite would also search the worktrees below .claude/ for pages.
    optimizeDeps: { entries: ["index.html", "demos/**/*.html"] },
  });
  web.server.on("request", vite.middlewares);
  return { url: web.url, close: async () => { await vite.close(); await web.close(); } };
});

// The two ways to be a finger. Both get what Chromium's DevTools protocol calls "touchStart", "touchMove" and "touchEnd",
// with the points of the fingers that are down: none at the end, which lifts all of them.

// Chromium: real touches.
const realTouch = cdp => (type, points) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });

// WebKit: pointer events.
const eventTouch = page => (type, points) => page.evaluate(sendPointerEvents, { type, points, slop: SLOP, sent: Date.now() });

// Runs in the page, so it cannot use anything outside itself.
function sendPointerEvents({ type, points, slop, sent }) {
  let bench = window.benchTouch;
  if (!bench) {
    bench = window.benchTouch = { nextId: 100, fingers: [] };
    // The browser does not know these pointers and would throw when asked to capture one. So the bench answers.
    const methods = Element.prototype;
    const { setPointerCapture, releasePointerCapture, hasPointerCapture } = methods;
    const find = id => bench.fingers.find(finger => finger.id === id);
    methods.setPointerCapture = function (id) {
      const finger = find(id);
      if (finger) finger.capture = this;
      else setPointerCapture.call(this, id);
    };
    methods.releasePointerCapture = function (id) {
      const finger = find(id);
      if (!finger) releasePointerCapture.call(this, id);
      else if (finger.capture === this) finger.capture = null;
    };
    methods.hasPointerCapture = function (id) {
      const finger = find(id);
      return finger ? finger.capture === this : hasPointerCapture.call(this, id);
    };
  }

  const under = ({ x, y }) => document.elementFromPoint(x, y) ?? document.documentElement;
  function send(target, name, finger, more) {
    const { id: pointerId, isPrimary, x, y } = finger;
    const event = new PointerEvent(name, {
      bubbles: true, cancelable: true, composed: true, view: window, pointerType: "touch", pointerId, isPrimary,
      clientX: x, clientY: y, screenX: x, screenY: y, width: 2, height: 2, ...more,
    });
    // As with a real touch, the time is when the finger did it, even if a busy page hears of it later.
    Object.defineProperty(event, "timeStamp", { value: sent - performance.timeOrigin });
    target.dispatchEvent(event);
  }
  // As in a browser, a change of capture is told just before the next event of the finger.
  function tellCapture(finger) {
    if (finger.capture && !finger.capture.isConnected) finger.capture = null;
    if (finger.capture === finger.told) return;
    if (finger.told) send(finger.told.isConnected ? finger.told : document, "lostpointercapture", finger);
    finger.told = finger.capture;
    if (finger.told) send(finger.told, "gotpointercapture", finger);
  }

  if (type === "touchStart") {
    for (const { x, y } of points) {
      const alone = !bench.fingers.length, target = under({ x, y });
      for (const other of bench.fingers) other.tap = false;
      // A touch belongs to the element it started on until it ends.
      const finger = { id: bench.nextId++, isPrimary: alone, x, y, start: { x, y }, tap: alone, capture: target, told: null };
      bench.fingers.push(finger);
      send(target, "pointerdown", finger, { button: 0, buttons: 1, pressure: 1 });
    }
  } else if (type === "touchMove") {
    points.forEach(({ x, y }, index) => {
      const finger = bench.fingers[index];   // gone if the page has loaded anew
      if (!finger || (x === finger.x && y === finger.y)) return;
      // Movement in whole points of the position, as Chromium counts it. A slow finger would otherwise never move.
      const movementX = Math.trunc(x) - Math.trunc(finger.x), movementY = Math.trunc(y) - Math.trunc(finger.y);
      Object.assign(finger, { x, y });
      if (Math.hypot(x - finger.start.x, y - finger.start.y) > slop) finger.tap = false;
      tellCapture(finger);
      send(finger.capture ?? under(finger), "pointermove", finger, { button: -1, buttons: 1, pressure: 1, movementX, movementY });
    });
  } else {
    while (bench.fingers.length) {
      const finger = bench.fingers[0];
      tellCapture(finger);
      send(finger.capture ?? under(finger), "pointerup", finger, { button: 0 });
      finger.capture = null;
      tellCapture(finger);
      bench.fingers.shift();
      if (!finger.tap) continue;
      // The click goes to what is under the start point now, after the page has answered the lift.
      Object.assign(finger, finger.start);
      const target = under(finger);
      if (!target.closest(":disabled")) send(target, "click", finger, { button: 0, detail: 1, isPrimary: false });
    }
  }
}

let browserNamed = false;

export async function openPhone({ mode = "app", path = "", live = false, html } = {}) {
  const size = MODES[mode];
  if (!size) throw new Error(`There is no mode "${mode}"`);
  const demo = path.startsWith("demos/");
  const server = demo ? await devServer() : live ? { url: LIVE, release() {} } : await distServer();
  const url = new URL(path, server.url);
  // A browser for each phone, on purpose. One for all was slower, on 4 cores 27 s instead of 14 s for 15 checks of the game.
  const browser = await loadPlaywright()[ENGINE].launch();
  const byEvents = ENGINE !== "chromium" || process.env.PHONE_TOUCH === "events";
  if (!browserNamed) console.log(`Browser: ${ENGINE} ${browser.version()}, ${byEvents ? "pointer events as touch" : "real touch"}`);
  browserNamed = true;
  const viewport = { width: 402, height: size.height };
  const context = await browser.newContext({ viewport, screen: viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

  const requests = new Map(), errors = new Set();   // requests: one line for each address
  const note = (address, line) => requests.has(address) || requests.set(address, line);
  const foreign = address => /^(https?|wss?):/.test(address) && new URL(address).host !== url.host;
  const noteForeign = address => foreign(address) && note(address, `request to another server: ${address}`);
  context.on("request", request => noteForeign(request.url()));
  context.on("response", answer => answer.status() >= 400 && note(answer.url(), `${answer.status()} ${answer.url()}`));
  context.on("requestfailed", request => {
    // The page gave the request up itself, for example with an AbortController or by reloading. Chromium calls this
    // ERR_ABORTED, WebKit says "cancelled" in one sentence or another.
    const why = request.failure()?.errorText;
    if (!/^net::ERR_ABORTED$|cancelled$/.test(why)) note(request.url(), `failed: ${request.url()} (${why})`);
  });
  context.on("weberror", event => errors.add(event.error().message));
  context.on("console", message => {
    if (message.type() === "assert") errors.add(`console.assert failed: ${message.text()}`);
    if (message.type() !== "error") return;
    const address = message.text().startsWith("Failed to load resource") && message.location().url;
    if (address) note(address, `${message.text()} ${address}`);
    else errors.add(message.text());
  });

  // Nothing is sent to other servers. Sockets do not go through the same door as other requests.
  await context.route(address => foreign(address.href), route => route.abort());
  await context.routeWebSocket(address => foreign(address.href), socket => {
    noteForeign(socket.url());
    socket.close();
  });

  if (html !== undefined) await context.route(url.href, route => route.fulfill({ contentType: "text/html", body: html }));

  const page = await context.newPage();
  page.on("crash", () => errors.add("the page crashed"));

  let closing;
  const close = () => (closing ??= shutDown());
  async function shutDown() {
    // One round trip, so that messages still on their way arrive. A hanging page must not hang the bench.
    await Promise.race([page.evaluate(() => 0).catch(() => {}), sleep(1000, null, { ref: false })]);
    // An error that names an address from the list above is the same problem again.
    const lines = [...requests.values(), ...[...errors].filter(text => ![...requests.keys()].some(address => text.includes(address)))];
    await browser.close();
    await server.release();
    // Our own server has a new port every time, so it is left out.
    return lines.map(line => line.replaceAll(`${url.origin}/`, "/"));
  }

  let touch;
  try {
    const cdp = ENGINE === "chromium" && await context.newCDPSession(page);
    touch = byEvents ? eventTouch(page) : realTouch(cdp);
    if (cdp && size.top) {
      const { top, bottom } = size;
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, bottom, bottomMax: bottom } });
    }
    await page.goto(url.href);
  } catch (error) {
    // Closing here too, so that a phone that did not open leaves no browser behind.
    throw new Error([error.message, ...await close()].join("\n"));
  }

  /** Puts fingers down, moves them for `ms` if they move at all, and lifts them. `at(t)` gives their points, t from 0 to 1. */
  async function play(sent, ms, at, moves = true) {
    function send(type, points = []) {
      const done = touch(type, points);
      done.catch(() => {});   // `finished` reports it. Until then, a failure must not end the whole run.
      sent.push(done);
    }
    // Not waiting for the page keeps the times of the fingers, even when it draws slowly.
    const steps = moves ? Math.max(2, Math.round(ms / 16)) : 1, start = Date.now();
    send("touchStart", at(0));
    for (let step = 1; step <= steps; step++) {
      await sleep(Math.max(0, start + (ms * step) / steps - Date.now()));
      if (moves) send("touchMove", at(step / steps));
    }
    send("touchEnd");
  }
  /** Waits for the page only after everything `fingers` sends is on its way. */
  async function finished(fingers) {
    const sent = [];
    await fingers(sent);
    await Promise.all(sent);
  }
  // Unlike the others, this waits for the page: a busy one must still see the finger down for the whole time.
  async function hold(at, ms = 600) {
    await touch("touchStart", [at]);
    await sleep(ms);
    await touch("touchEnd", []);
  }
  const between = (from, to, t) => from + (to - from) * t;
  const line = (from, to) => t => [{ x: between(from.x, to.x, t), y: between(from.y, to.y, t) }];
  const tap = at => finished(sent => play(sent, 50, () => [at], false));
  const drag = (from, to, ms = 300) => finished(sent => play(sent, ms, line(from, to)));
  const pinch = (at, fromGap, toGap, ms = 300) => finished(sent => play(sent, ms, t => {
    const half = between(fromGap, toGap, t) / 2;
    return [{ x: at.x - half, y: at.y }, { x: at.x + half, y: at.y }];
  }));
  // One piece: a wait for the page between the touches could make the pause too long for a double tap.
  const doubleTapDrag = (from, to, ms = 300) => finished(async sent => {
    await play(sent, 50, () => [from], false);
    await sleep(80);
    await play(sent, ms, line(from, to));
  });

  return { page, safeAreas: ENGINE === "chromium", tap, hold, drag, pinch, doubleTapDrag, close };
}
