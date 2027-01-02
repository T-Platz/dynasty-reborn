// The test bench: an iPhone 18 Pro in a browser, for `npm run shot`, `npm run check` and the files in checks/.
//
//   const phone = await openPhone({ mode, path, live });
//     mode  "app" (default): the installed game, 402 x 874 points, notch 62 and home bar 34
//           "safari": a browser tab, 402 x 681 points, without these areas
//     path  "" (default) is the game from dist/, "demos/name.html" comes from the Vite dev server; "?query" may follow
//     live  true takes the game from the published page (demos stay local)
//   phone.page      the Playwright page, already loaded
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
// PHONE_BROWSER picks the engine. Only chromium works so far: safe areas and fingers use its DevTools protocol.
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

// The built game in a subfolder, as on GitHub Pages.
const distServer = shared(async () => {
  const dist = join(ROOT, "dist");
  if (!existsSync(join(dist, "index.html"))) throw new Error("dist/ is missing: run `npm run build` first");
  const server = await listen(async (request, response) => {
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
});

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

export async function openPhone({ mode = "app", path = "", live = false } = {}) {
  const size = MODES[mode];
  if (!size) throw new Error(`There is no mode "${mode}"`);
  const demo = path.startsWith("demos/");
  const server = demo ? await devServer() : live ? { url: LIVE, release() {} } : await distServer();
  const url = new URL(path, server.url);
  // A browser for each phone, on purpose. One for all was slower, on 4 cores 27 s instead of 14 s for 15 checks of the game.
  const browser = await loadPlaywright()[ENGINE].launch();
  const viewport = { width: 402, height: size.height };
  const context = await browser.newContext({ viewport, screen: viewport, deviceScaleFactor: 3, hasTouch: true, isMobile: true });

  const requests = new Map(), errors = new Set();   // requests: one line for each address
  const note = (address, line) => requests.has(address) || requests.set(address, line);
  const foreign = address => /^(https?|wss?):/.test(address) && new URL(address).host !== url.host;
  const noteForeign = address => foreign(address) && note(address, `request to another server: ${address}`);
  context.on("request", request => noteForeign(request.url()));
  context.on("response", answer => answer.status() >= 400 && note(answer.url(), `${answer.status()} ${answer.url()}`));
  context.on("requestfailed", request => {
    // ERR_ABORTED: the page gave the request up itself, for example with an AbortController or by reloading.
    const why = request.failure()?.errorText;
    if (why !== "net::ERR_ABORTED") note(request.url(), `failed: ${request.url()} (${why})`);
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

  let cdp;
  try {
    cdp = await context.newCDPSession(page);
    if (size.top) {
      const { top, bottom } = size;
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, topMax: top, bottom, bottomMax: bottom } });
    }
    await page.goto(url.href);
  } catch (error) {
    // Closing here too, so that a phone that did not open leaves no browser behind.
    throw new Error([error.message, ...await close()].join("\n"));
  }

  const touch = (type, ...points) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });
  /** Puts fingers down, moves them for `ms` if they move at all, and lifts them. `at(t)` gives their points, t from 0 to 1. */
  async function gesture(ms, at, moves = true) {
    const sent = [];
    function send(type, ...points) {
      const done = touch(type, ...points);
      done.catch(() => {});   // Promise.all reports it. Until then, a failure must not end the whole run.
      sent.push(done);
    }
    // Not waiting for the page keeps the times of the fingers, even when it draws slowly.
    const steps = moves ? Math.max(2, Math.round(ms / 16)) : 1, start = Date.now();
    send("touchStart", ...at(0));
    for (let step = 1; step <= steps; step++) {
      await sleep(Math.max(0, start + (ms * step) / steps - Date.now()));
      if (moves) send("touchMove", ...at(step / steps));
    }
    send("touchEnd");
    await Promise.all(sent);
  }
  // Unlike the others, this waits for the page: a busy one must still see the finger down for the whole time.
  async function hold(at, ms = 600) {
    await touch("touchStart", at);
    await sleep(ms);
    await touch("touchEnd");
  }
  const between = (from, to, t) => from + (to - from) * t;
  const tap = at => gesture(50, () => [at], false);
  const drag = (from, to, ms = 300) => gesture(ms, t => [{ x: between(from.x, to.x, t), y: between(from.y, to.y, t) }]);
  const pinch = (at, fromGap, toGap, ms = 300) => gesture(ms, t => {
    const half = between(fromGap, toGap, t) / 2;
    return [{ x: at.x - half, y: at.y }, { x: at.x + half, y: at.y }];
  });
  async function doubleTapDrag(from, to, ms) {
    await tap(from);
    await sleep(80);
    await drag(from, to, ms);
  }

  return { page, tap, hold, drag, pinch, doubleTapDrag, close };
}
