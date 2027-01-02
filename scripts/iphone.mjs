// A last look before publishing: the built game in Apple's simulated iPhone 17 Pro with iOS 26 and the real Safari.
// Run `npm run build`, then `node scripts/iphone.mjs`: only on a Mac with Xcode, usually GitHub's
// (.github/workflows/iphone.yml). Why this iPhone and not a newer one: vault/decisions.md.
//
// It starts the simulator, opens the game, takes a picture, and with Safari's remote control does one tap, one drag,
// a double tap and a long press. On your own Mac it shuts down your simulators.
//
// A red run says in its last lines why:
//   The game               something was seen: an error, a missing file, no drawing, or a finger that made Safari scroll,
//                          zoom, select text or take the touch away from the canvas
//   Machine, not the game  the simulator, Safari or its remote control failed before the game was looked at
//   Unclear                something failed after that, or Safari fetched the game and then heard nothing of it. A game
//                          that hangs looks like a remote control that does.
//
// The remote control is not a finger: it lifts at 0,0, which the script in the page repairs, and a double tap is two
// taps with a longer gap than a thumb leaves.
import { execFile, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { inflateSync } from "node:zlib";
import { ROOT, serveDist } from "./phone.mjs";

const DEVICE = "iPhone 17 Pro";
const IOS = "26.";   // iOS 27 overwhelmed GitHub's standard Mac
const DRIVER_PORT = 4447;
const MINUTES = 11;   // for all of it. The job has 15.
const OUT = join(ROOT, "screenshots");

// ---------------------------------------------------------------------------------------------------------------------
// In the page. `watch` runs before the game does and cannot use anything outside itself.

function watch() {
  const probe = window.probe = { events: [] };
  const report = what => fetch("report", { method: "POST", body: JSON.stringify(what) }).catch(() => {});
  addEventListener("error", event => report({ error: event.message
    ? `${event.message} (${event.filename}:${event.lineno}:${event.colno})`
    : `could not load ${event.target.src || event.target.href}` }), true);
  addEventListener("unhandledrejection", event => report({ error: `unhandled rejection: ${event.reason?.stack || event.reason}` }));
  const { error } = console;
  console.error = (...args) => { report({ error: `console.error: ${args.join(" ")}` }); error.apply(console, args); };

  // The remote control lifts every finger at 0,0, and the game would take that for a throw into the corner. So no move
  // to there reaches it, and the `pointerup` is handed on with the place where the finger was last. This comes before
  // all other listeners.
  const places = new Map();
  for (const type of ["pointerdown", "pointermove", "pointerup"]) {
    addEventListener(type, event => {
      const { pointerId, pointerType, isPrimary, button, buttons, clientX, clientY } = event;
      if (clientX || clientY) return places.set(pointerId, { clientX, clientY });
      const place = places.get(pointerId);
      if (!place) return;
      event.stopImmediatePropagation();
      if (type !== "pointerup") return;
      probe.events.push({ type: "repaired" });
      event.target.dispatchEvent(new PointerEvent(type,
        { pointerId, pointerType, isPrimary, button, buttons, ...place, bubbles: true, cancelable: true, composed: true }));
    }, true);
  }

  // Told at once: when Safari scrolls, its remote control can stop answering. Only the page and the canvas count, because
  // a list in a panel may scroll.
  addEventListener("scroll", event => event.target === document && report({ fault: "the page scrolled" }), true);
  addEventListener("pointercancel", event => event.target instanceof HTMLCanvasElement
    && report({ fault: "Safari took the finger away from the canvas (pointercancel)" }), true);

  const note = ({ type, clientX, clientY, changedTouches }) => {
    const { clientX: x, clientY: y } = changedTouches?.[0] ?? { clientX, clientY };
    probe.events.push({ type, x, y });
  };
  const types = "pointerdown pointermove pointerup pointercancel touchstart touchmove touchend touchcancel click dblclick contextmenu";
  for (const type of types.split(" ")) addEventListener(type, note, { capture: true, passive: true });

  probe.result = () => {
    const counts = new Map();
    for (const { type } of probe.events) counts.set(type, (counts.get(type) ?? 0) + 1);
    const down = probe.events.find(event => event.type === "pointerdown");
    return {
      events: [...counts],
      down: down ? `${Math.round(down.x)},${Math.round(down.y)}` : "",
      scale: +visualViewport.scale.toFixed(2),
      selected: String(getSelection()).trim().slice(0, 30),
    };
  };

  addEventListener("load", () => setTimeout(() => report({ loaded: true }), 3000));
}

// ---------------------------------------------------------------------------------------------------------------------
// The picture in words, as checks/page-opens.mjs does it: the main colors and where they are.

/** Reads a PNG without interlacing, 8 or 16 bits per channel, with or without alpha. */
function decodePng(file) {
  let width, height, depth, type, interlaced;
  const data = [];
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    const name = file.toString("ascii", at + 4, at + 8), body = file.subarray(at + 8, at + 8 + file.readUInt32BE(at));
    if (name === "IHDR") [width, height, depth, type, interlaced] = [body.readUInt32BE(0), body.readUInt32BE(4), body[8], body[9], body[12]];
    if (name === "IDAT") data.push(body);
  }
  const channels = { 2: 3, 6: 4 }[type];
  if (!channels || interlaced || (depth !== 8 && depth !== 16)) throw new Error(`cannot read this PNG: color type ${type}, ${depth} bits`);
  const size = channels * depth / 8, row = width * size, raw = inflateSync(Buffer.concat(data)), pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const i = y * row + x, left = x >= size ? pixels[i - size] : 0, up = y ? pixels[i - row] : 0, corner = x >= size && y ? pixels[i - row - size] : 0;
      let guess = [0, left, up, (left + up) >> 1][filter];
      if (filter === 4) {
        const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner);
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[i] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  const pixel = (x, y) => [0, 1, 2].map(channel => pixels[y * row + x * size + channel * depth / 8]);
  return { width, height, pixel };
}

function lookAt(file) {
  const { width, height, pixel } = decodePng(readFileSync(file));
  const columns = 60, rows = 120, groups = new Map(), at = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const rgb = pixel(Math.floor((x + 0.5) * width / columns), Math.floor((y + 0.5) * height / rows));
      const key = rgb.map(value => value >> 5).join();
      const group = groups.get(key) ?? { count: 0, sum: [0, 0, 0] };
      groups.set(key, group);
      group.count++;
      rgb.forEach((value, channel) => group.sum[channel] += value);
      at.push(group);
    }
  }
  const main = [...groups.values()].filter(group => group.count >= at.length / 100).sort((a, b) => b.count - a.count);
  for (const group of main) {
    group.color = "#" + group.sum.map(sum => Math.round(sum / group.count).toString(16).padStart(2, "0")).join("");
    group.share = group.count / at.length;
  }
  const colors = main.map(group => `${group.color} ${Math.round(group.share * 100)}%`).join(", ");
  return { main, line: `${width}x${height} | ${colors}` };
}

// ---------------------------------------------------------------------------------------------------------------------
// The simulator

const began = Date.now();
const faults = new Set();   // what is wrong with the game
const UNCLEAR = "Unclear: the machine or the game";
let current = "start", blame = "Machine, not the game", advice = "Run it again.", driver;
const since = from => ((Date.now() - from) / 1000).toFixed(1);

/** Runs one part with its own limit. A part that fails ends the run, and `blame` says whose fault it may be. */
async function step(name, seconds, work) {
  current = name;
  console.log(`\n=== ${name} (at most ${seconds} s; ${since(began)} s so far, load ${loadavg()[0].toFixed(0)})`);
  let timer;
  try {
    const late = new Promise((_, fail) => timer = setTimeout(fail, seconds * 1000, new Error(`not done after ${seconds} s`)));
    return await Promise.race([work(), late]);
  } finally {
    clearTimeout(timer);
  }
}

const runFile = promisify(execFile);
async function output(command, args, seconds = 30) {
  const { stdout } = await runFile(command, args, { timeout: seconds * 1000, killSignal: "SIGKILL", maxBuffer: 50e6 });
  return stdout.trim();
}
/** For what may fail: prints why and goes on. */
const attempt = (command, args, seconds) =>
  output(command, args, seconds).catch(error => console.log(`${command} ${args.join(" ")}: ${error.message.slice(0, 500)}`));

async function chooseDevice() {
  const { devices } = JSON.parse(await output("xcrun", ["simctl", "list", "-j", "devices", "available"], 140));
  const found = Object.entries(devices).flatMap(([runtime, list]) => {
    const ios = runtime.match(/SimRuntime\.iOS-([\d-]+)$/)?.[1].replaceAll("-", ".");
    const device = ios?.startsWith(IOS) && list.find(device => device.name === DEVICE);
    return device ? [{ ...device, ios }] : [];
  }).sort((a, b) => b.ios.localeCompare(a.ios, "en", { numeric: true }));
  if (!found.length) {
    advice = "Running it again does not help: see vault/decisions.md.";
    throw new Error(`no ${DEVICE} with iOS ${IOS}x among the simulators`);
  }
  console.log(`${found[0].name}, iOS ${found[0].ios}, runner image ${process.env.ImageOS} ${process.env.ImageVersion}`);
  return found[0];
}

// Daemons of the simulated iPhone that a browser does not need. Right after a boot they are most of the load. launchd in
// the simulator reads this list when it starts and leaves them out.
const NOT_NEEDED = `apsd chronod amsengagementd amsondevicestoraged appstored itunescloudd financed ap.adprivacyd
  ap.promotedcontentd siriinferenced siriactionsd intelligenceplatformd intelligencecontextd intelligenceflowd
  textunderstandingd suggestd parsecd cloudd bird icloudmailagent email.maild dataaccess.dataaccessd weatherd
  familycircled ScreenTimeAgent UsageTrackingAgent photoanalysisd mediaanalysisd spotlightknowledged
  spotlightknowledged.updater healthappd activityawardsd activitysharingd fitnesscoachingd homed homeeventsd
  geoanalyticsd diagnosticextensionsd`.split(/\s+/).map(name => `com.apple.${name}`);

function quiet(udid) {
  const folder = `/private/var/tmp/com.apple.CoreSimulator.SimDevice.${udid}`;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, "disabled.plist");
  console.log(`${existsSync(file) ? "Replacing" : "Writing"} ${file}: ${NOT_NEEDED.length} services off`);
  writeFileSync(file, `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict>\n`
    + NOT_NEEDED.map(name => `<key>${name}</key><true/>`).join("\n") + "\n</dict></plist>\n");
}

async function boot({ udid }) {
  await attempt("xcrun", ["simctl", "shutdown", "all"], 30);
  quiet(udid);
  // Boots and reports its progress until the system is up.
  await new Promise((done, fail) => {
    const child = spawn("xcrun", ["simctl", "bootstatus", udid, "-b"], { stdio: "inherit", timeout: 300_000, killSignal: "SIGKILL" });
    child.on("error", fail);
    child.on("exit", (code, signal) => code === 0 ? done() : fail(new Error(`simctl bootstatus: ${signal ?? `exit ${code}`}`)));
  });
  await sleep(60_000);   // the first minute after a boot is the busiest
}

// ---------------------------------------------------------------------------------------------------------------------
// Safari

let asked = false, loaded = false;

/** The game with the watching script in it, and the address the script reports to. */
function serveGame() {
  const html = readFileSync(join(ROOT, "dist", "index.html"), "utf8");
  if (!html.includes("<head>")) throw new Error("dist/index.html has no <head> to put the watching script in");
  const watched = html.replace("<head>", () => `<head><script>(${watch})()</script>`);
  return serveDist((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    // Safari also asks for icons outside the folder of the game. Only what is missing inside it is a fault.
    response.on("finish", () => response.statusCode >= 400 && pathname.startsWith("/dynasty-reborn/")
      && faults.add(`a file is missing: ${pathname}`));
    if (pathname === "/dynasty-reborn/report") {
      let body = "";
      request.setEncoding("utf8").on("data", part => body += part).on("end", () => {
        const report = JSON.parse(body);
        const fault = report.error ? `error in the page: ${report.error}` : report.fault && `${current}: ${report.fault}`;
        if (fault) {
          faults.add(fault);
          console.log(`The page reports: ${fault}`);
        }
        loaded ||= report.loaded;
        response.writeHead(204).end();
      });
    } else if (pathname === "/dynasty-reborn/") {
      asked = true;
      response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(watched);
    } else return false;
    return true;
  });
}

/** A picture of the whole screen, with the status bar and Safari's own bars. */
async function screenPicture(udid, name) {
  const file = join(OUT, `${name}.png`);
  await output("xcrun", ["simctl", "io", udid, "screenshot", file], 45);
  console.log(`Picture ${name}: ${lookAt(file).line}`);
}

/** Without remote control, so that a fault of the game shows even if that part does not work. */
async function open(udid, url) {
  await output("xcrun", ["simctl", "openurl", udid, url], 40);
  const end = Date.now() + 70_000;
  while (!loaded) {
    if (Date.now() > end) {
      if (asked) blame = UNCLEAR;
      throw new Error(asked ? "Safari fetched the game, but the page never reported back" : "Safari never asked for the page");
    }
    await sleep(500);
  }
  await screenPicture(udid, "iphone-safari");
}

async function request(method, path, body, seconds = 30) {
  try {
    const response = await fetch(`http://localhost:${DRIVER_PORT}${path}`, {
      method, signal: AbortSignal.timeout(seconds * 1000), headers: { "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    const { value } = await response.json();
    if (!response.ok) throw new Error(`${value?.error}: ${value?.message}`);
    return value;
  } catch (error) {
    // Which call it was, and under the same name, so that a timeout is still known as one.
    const why = error.cause ? `${error.message} (${error.cause.code ?? error.cause.message})` : error.message;
    throw Object.assign(new Error(`WebDriver ${method} ${path}: ${why}`), { name: error.name });
  }
}

async function startRemoteControl({ udid }) {
  // Safari as it was left by the step before could be in the way.
  await attempt("xcrun", ["simctl", "terminate", udid, "com.apple.mobilesafari"], 20);
  await attempt("sudo", ["-n", "safaridriver", "--enable"], 20);
  driver = spawn("safaridriver", ["-p", String(DRIVER_PORT)], { stdio: "ignore" });
  driver.on("error", error => console.log(`safaridriver: ${error.message}`));
  for (let i = 0; ; i++) {
    try { await request("GET", "/status", undefined, 5); break; }
    catch (error) { if (i === 20) throw error; }
    await sleep(500);
  }
  const alwaysMatch = { browserName: "Safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": udid };
  const start = () => request("POST", "/session", { capabilities: { alwaysMatch } }, 90);
  const session = await start().catch(async error => {
    console.log(`Once more after: ${error.message}`);
    await sleep(3000);
    return start();
  });
  return safari(session.sessionId);
}

/** Safari's remote control. Points are those of the page, as in the bench. */
function safari(session) {
  const call = (method, path, body) => request(method, `/session/${session}${path}`, body);
  const move = ({ x, y }, duration = 0) => ({ type: "pointerMove", duration, origin: "viewport", x: Math.round(x), y: Math.round(y) });
  const down = { type: "pointerDown", button: 0 }, up = { type: "pointerUp", button: 0 };
  const pause = duration => ({ type: "pause", duration });
  const along = (from, to, ms = 300, steps = 10) => Array.from({ length: steps }, (_, i) =>
    move({ x: from.x + (to.x - from.x) * (i + 1) / steps, y: from.y + (to.y - from.y) * (i + 1) / steps }, ms / steps));
  /** The finger really leaves at the DELETE, so each touch is a call of its own. */
  async function finger(actions) {
    await call("POST", "/actions", { actions: [{ type: "pointer", id: "finger", parameters: { pointerType: "touch" }, actions }] });
    await call("DELETE", "/actions");
  }
  return {
    run: expression => call("POST", "/execute/sync", { script: `return ${expression};`, args: [] }),
    open: url => call("POST", "/url", { url }),
    screenshot: async file => writeFileSync(file, Buffer.from(await call("GET", "/screenshot"), "base64")),
    tap: at => finger([move(at), down, pause(50), up]),
    hold: (at, ms) => finger([move(at), down, pause(ms), up]),
    drag: (from, to) => finger([move(from), down, ...along(from, to), up]),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// What is asked of the game

async function load(browser, url) {
  await browser.open(url);
  for (const end = Date.now() + 20_000; !await browser.run("document.readyState === 'complete' && !!window.probe");) {
    if (Date.now() > end) throw new Error("the page did not finish loading");
    await sleep(500);
  }
}

/** As in checks/page-opens.mjs: only the canvas, so that the title cannot pass for a drawing. */
async function lookAtGame(browser, url) {
  await load(browser, url);
  await browser.run("document.head.insertAdjacentHTML('beforeend', '<style>body * { visibility: hidden !important } "
    + "canvas { visibility: visible !important } html, body { background: #ff00ff !important }</style>')");
  const file = join(OUT, "iphone-canvas.png");
  let drawn, line;
  for (const end = Date.now() + 20_000; !drawn && Date.now() < end;) {
    await sleep(1000);
    await browser.screenshot(file);
    const found = lookAt(file);
    const bare = found.main.find(group => group.color === "#ff00ff")?.share ?? 0;
    drawn = found.main.length >= 2 && found.main[0].share <= 0.97 && bare < 0.5;
    line = found.line;
  }
  console.log(`Picture iphone-canvas: ${line}`);
  if (!drawn) faults.add(`the canvas shows no drawing: ${line}`);
}

const point = (x, y) => ({ x, y });
const AT = point(200, 300);
const GESTURES = {
  "tap": browser => browser.tap(AT),
  "drag": browser => browser.drag(point(200, 450), point(200, 250)),
  "double tap": async browser => { await browser.tap(AT); await browser.tap(AT); },
  "long press": browser => browser.hold(AT, 600),
};

/** On a freshly loaded page, so that what an earlier finger has opened is not in the way. */
async function gesture(browser, url, name) {
  await load(browser, url);
  await GESTURES[name](browser);
  await sleep(1000);   // for the click, the glide and the zoom after the finger has left
  const { events, down, scale, selected } = await browser.run("probe.result()");
  console.log(`${events.map(([type, count]) => count > 1 ? `${type}x${count}` : type).join(" ") || "no events"}\n`
    + `down at ${down || "-"}, scale ${scale}, selected "${selected}"`);
  if (!down || (name === "drag" && !events.some(([type]) => type === "pointermove"))) throw new Error("the finger did not reach the page");
  if (scale !== 1) faults.add(`${name}: the page zoomed to ${scale}`);
  if (selected) faults.add(`${name}: text got selected: "${selected}"`);
}

// ---------------------------------------------------------------------------------------------------------------------

/** A line that GitHub shows on the page of the run, also without the log. */
function annotate(kind, title, text) {
  const escape = text => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  console.log(`::${kind} title=${escape(title).replaceAll(":", "%3A").replaceAll(",", "%2C")}::${escape(text)}`);
}

async function finish(stopped) {
  console.log(`\n=== result after ${since(began)} s`);
  if (stopped) {
    console.log((await attempt("ps", ["-Ao", "pcpu,pmem,comm", "-r"], 10))?.split("\n").slice(0, 12).join("\n"));
    // Without asking anybody: a stalled machine may never answer simctl, and the job still has its pictures to keep.
    await attempt("pkill", ["-9", "-f", "launchd_sim"], 20);
  }
  driver?.kill("SIGKILL");
  if (faults.size) annotate("error", "The game", [...faults].join("\n"));
  const load = loadavg().map(value => value.toFixed(0)).join(" ");
  if (stopped) annotate("error", blame, `${stopped}\nThe game was not checked to the end. Load ${load}. ${faults.size ? "" : advice}`);
  if (!faults.size && !stopped) annotate("notice", "iPhone", `The game is fine in Safari. ${since(began)} s.`);
  process.exit(faults.size || stopped ? 1 : 0);
}

mkdirSync(OUT, { recursive: true });
// So that a missing build is not taken for a fault of the machine.
if (!existsSync(join(ROOT, "dist", "index.html"))) throw new Error("dist/ is missing: run `npm run build` first");
setTimeout(() => finish(`Not done after ${MINUTES} minutes, during "${current}".`), MINUTES * 60_000);
let stopped;
try {
  const device = await step("find the simulator", 150, chooseDevice);
  await step("start the simulator", 300, () => boot(device));
  const url = await step("open the game in Safari", 130, async () => {
    const server = await serveGame();
    await open(device.udid, server.url);
    return server.url;
  });
  const browser = await step("start the remote control", 210, () => startRemoteControl(device));
  blame = UNCLEAR;   // from here on the game runs while the remote control talks to it
  await step("look at the game", 70, () => lookAtGame(browser, url));
  for (const name of Object.keys(GESTURES)) await step(`do the ${name}`, 60, () => gesture(browser, url, name));
  await step("picture after the long press", 50, () => screenPicture(device.udid, "iphone-long-press"));
} catch (error) {
  stopped = `Could not ${current}: ${error.message}`;
}
await finish(stopped);
