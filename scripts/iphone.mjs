// A trial with Apple's simulated iPhone 17 Pro and its real Safari. Run `npm run build` first.
//   node scripts/iphone.mjs bench  the gestures below in Chromium's test bench, to compare with (writes bench.json)
//   node scripts/iphone.mjs PART   one part of the trial in the simulator: only on a Mac with Xcode. The parts and their
//                                  order: .github/workflows/iphone.yml. Each is a step of its own there, because the
//                                  simulator can stall the whole machine, and then only finished steps may keep a log.
// Everything worth knowing goes to the log, pictures go to screenshots/. No packages: Safari is driven through its own
// WebDriver server, safaridriver, with plain requests.
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { cpus, homedir, loadavg, totalmem } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { inflateSync } from "node:zlib";
import { openPhone, ROOT, serveDist } from "./phone.mjs";

const DEVICE = "iPhone 17 Pro";
const DRIVER_PORT = 4447;
const OUT = join(ROOT, "screenshots");
const BENCH = join(OUT, "bench.json");
const STATE = join(OUT, "state.json");      // what one part leaves for the next
const WATCHLOG = join(OUT, "watchdog.log");
const DRIVERLOG = join(OUT, "safaridriver.log");
// When the trial must be over, so that the job ends by itself. Set by the workflow, in seconds since 1970.
const DEADLINE = Number(process.env.TRIAL_DEADLINE || Infinity) * 1000;

// ---------------------------------------------------------------------------------------------------------------------
// In the page. `watch` runs before the game does and cannot use anything outside itself.

function watch(send) {
  const probe = window.probe = { errors: [], warnings: [], events: [] };
  history.scrollRestoration = "manual";   // every gesture starts on a page that has not moved
  const report = what => send && fetch("report", { method: "POST", body: JSON.stringify(what) }).catch(() => {});
  const fail = text => { probe.errors.push(text); report({ error: text }); };
  addEventListener("error", event => fail(event.message
    ? `${event.message} (${event.filename}:${event.lineno}:${event.colno})`
    : `could not load ${event.target.src || event.target.href}`), true);
  addEventListener("unhandledrejection", event => fail(`unhandled rejection: ${event.reason?.stack || event.reason}`));
  const { error, warn } = console;
  console.error = (...args) => { fail(`console.error: ${args.join(" ")}`); error.apply(console, args); };
  console.warn = (...args) => { probe.warnings.push(args.join(" ")); warn.apply(console, args); };

  function note(event) {
    const point = event.changedTouches?.[0] ?? event;
    const { type, timeStamp: time, pointerType, isPrimary, width, height, pressure, detail, isTrusted } = event;
    probe.events.push({ type, time, x: point.clientX, y: point.clientY, pointerType, isPrimary, width, height, pressure,
      detail, isTrusted, fingers: event.touches?.length ?? 0 });
  }
  const types = "pointerdown pointermove pointerup pointercancel gotpointercapture lostpointercapture touchstart touchmove "
    + "touchend touchcancel mouseover mousedown mousemove mouseup click dblclick contextmenu selectstart selectionchange "
    + "gesturestart gesturechange gestureend scroll";
  for (const type of types.split(" ")) addEventListener(type, note, { capture: true, passive: true });
  visualViewport.addEventListener("resize", () => probe.events.push({ type: "viewportresize", fingers: 0 }));

  probe.result = () => {
    const counts = new Map();
    for (const { type } of probe.events) counts.set(type, (counts.get(type) ?? 0) + 1);
    const of = type => probe.events.filter(event => event.type === type);
    const [down] = of("pointerdown"), up = of("pointerup").at(-1);
    const at = event => `${Math.round(event.x)},${Math.round(event.y)}`;
    return {
      events: [...counts],
      down: down ? `${at(down)} ${down.pointerType}${down.isPrimary ? " primary" : ""} size ${Math.round(down.width)}x${Math.round(down.height)}`
        + ` pressure ${+down.pressure.toFixed(2)}${down.isTrusted ? "" : " NOT TRUSTED"}` : "none",
      up: up && down ? `${at(up)} after ${Math.round(up.time - down.time)} ms` : "none",
      fingers: Math.max(0, ...probe.events.map(event => event.fingers)),
      clicks: of("click").length,
      scrolled: `${Math.round(scrollX)},${Math.round(scrollY)}`,
      scale: +visualViewport.scale.toFixed(2),
      selected: String(getSelection()).trim().slice(0, 30),
    };
  };

  probe.environment = () => {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) "
      + "env(safe-area-inset-bottom) env(safe-area-inset-left)";
    document.documentElement.append(box);
    const { paddingTop: top, paddingRight: right, paddingBottom: bottom, paddingLeft: left } = getComputedStyle(box);
    box.remove();
    const gl = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
    const debug = gl?.getExtension("WEBGL_debug_renderer_info");
    const canvas = document.querySelector("canvas");
    return {
      safeArea: `top ${top}, right ${right}, bottom ${bottom}, left ${left}`,
      inner: `${innerWidth}x${innerHeight}`,
      devicePixelRatio,
      screen: `${screen.width}x${screen.height}, available ${screen.availWidth}x${screen.availHeight}`,
      coarsePointer: matchMedia("(pointer: coarse)").matches,
      standalone: matchMedia("(display-mode: standalone)").matches,
      userAgent: navigator.userAgent,
      webgl: gl ? gl.getParameter(gl.VERSION) : "none",
      renderer: gl ? gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "none",
      gameCanvas: canvas ? `${canvas.width}x${canvas.height} pixels` : "none",
    };
  };

  // Without any remote control, the server still learns what Safari is and what went wrong.
  addEventListener("load", () => setTimeout(() => report({ environment: probe.environment() }), 3000));
}

// A page for the fingers: a button and a lot of text. "guarded" forbids what the game does not want, "plain" shows what
// Safari does by itself. A drag that scrolls the plain page proves that the fingers are real.
function probePage(plain) {
  const guard = "html, body { overflow: hidden; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none }";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,"><title>probe</title>
<style>
  body { margin: 0; font: 28px/1.5 system-ui; color: #222; background: #fff }
  button { position: absolute; top: 125px; left: 100px; width: 200px; height: 50px }
  ${plain ? "" : guard}
</style></head><body><button>A button</button><div>${"Some words to select and to scroll over. ".repeat(80)}</div></body></html>`;
}

// ---------------------------------------------------------------------------------------------------------------------
// The same trial for both browsers. Each offers load(), run(expression) and the five gestures.

const point = (x, y) => ({ x, y });
const GESTURES = {
  "tap": fingers => fingers.tap(point(200, 300)),
  "tap on a button": fingers => fingers.tap(point(200, 150)),
  "drag": fingers => fingers.drag(point(200, 450), point(200, 250)),
  "double tap": fingers => fingers.doubleTap(point(200, 300)),
  "long press 0.6 s": fingers => fingers.hold(point(200, 300), 600),
  "pinch apart": fingers => fingers.pinch(point(200, 350), 80, 240),
};
const PAGES = [
  { name: "game", path: "", gestures: ["tap", "drag"] },
  { name: "guarded probe", path: "probe.html", gestures: Object.keys(GESTURES) },
  { name: "plain probe", path: "probe.html?plain", gestures: Object.keys(GESTURES) },
];

async function play(browser, gesture) {
  await browser.load();
  await browser.run("probe.events.length = 0");
  await GESTURES[gesture](browser);
  await sleep(1000);   // for the click, the glide and the zoom after the fingers have left
  return browser.run("probe.result()");
}

const describeResult = ({ events, down, up, fingers, clicks, scrolled, scale, selected }) =>
  `${events.map(([type, count]) => count > 1 ? `${type}x${count}` : type).join(" ") || "nothing"}\n`
  + `             down ${down} | up ${up} | touches ${fingers}, clicks ${clicks}, scrolled ${scrolled}, scale ${scale}, selected "${selected}"`;

function differences(iphone, chromium) {
  const types = result => result.events.map(([type]) => type);
  const only = (a, b) => types(a).filter(type => !types(b).includes(type)).join(" ");
  const found = [];
  if (only(iphone, chromium)) found.push(`only on the iPhone: ${only(iphone, chromium)}`);
  if (only(chromium, iphone)) found.push(`only in Chromium: ${only(chromium, iphone)}`);
  if (!found.length && types(iphone).join() !== types(chromium).join()) found.push("same events in another order");
  const state = { clicks: r => r.clicks, scrolls: r => r.scrolled !== "0,0", zooms: r => r.scale !== 1, selects: r => r.selected !== "" };
  for (const [name, get] of Object.entries(state)) {
    if (get(iphone) !== get(chromium)) found.push(`${name}: iPhone ${get(iphone)}, Chromium ${get(chromium)}`);
  }
  return found.length ? `DIFFERS: ${found.join("; ")}` : "same as Chromium";
}

// ---------------------------------------------------------------------------------------------------------------------
// Chromium

async function bench() {
  const results = {};
  for (const page of PAGES) {
    const html = page.path ? probePage(page.path.endsWith("plain")) : undefined;
    const phone = await openPhone({ mode: "safari", html });
    await phone.page.addInitScript(`(${watch})(false)`);
    const browser = {
      async load() {
        await phone.page.reload();
        if (!html) await phone.page.waitForSelector("canvas");
      },
      run: expression => phone.page.evaluate(expression),
      tap: phone.tap, drag: phone.drag, hold: phone.hold, pinch: phone.pinch,
      async doubleTap(at) { await phone.tap(at); await sleep(80); await phone.tap(at); },
    };
    for (const gesture of page.gestures) {
      const result = results[`${page.name}: ${gesture}`] = await play(browser, gesture);
      console.log(`${page.name}: ${gesture}\n  Chromium   ${describeResult(result)}`);
    }
    for (const problem of await phone.close()) console.log(`Problem: ${problem}`);
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(BENCH, JSON.stringify(results));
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
  const letter = group => main.includes(group) ? String.fromCharCode(65 + main.indexOf(group)) : ".";
  const map = Array.from({ length: 8 }, (_, row) => Array.from({ length: 6 }, (_, column) =>
    letter(at[Math.floor((row + 0.5) * rows / 8) * columns + Math.floor((column + 0.5) * columns / 6)])).join(""));
  const colors = main.map(group => `${letter(group)} ${group.color} ${Math.round(group.share * 100)}%`).join(", ");
  return { main, line: `${width}x${height} | ${colors} | ${map.join(" ")}` };
}

// ---------------------------------------------------------------------------------------------------------------------
// The simulator

const began = Date.now(), times = [], problems = [];
let current = "start", state = {};
const keep = more => writeFileSync(STATE, JSON.stringify(Object.assign(state, more)));
const since = from => ((Date.now() - from) / 1000).toFixed(1);
const load = () => loadavg().map(value => value.toFixed(0)).join(" ");

const hung = error => error.name === "TimeoutError" || error.message.startsWith("not done after");

/**
 * Runs a part of the trial with its own limit. A failure is noted and fails the trial, unless the part is `optional` and
 * nothing hung. The trial goes on, unless `ends` says otherwise.
 */
async function step(name, seconds, work, { optional = false, ends = () => false } = {}) {
  current = name;
  console.log(`\n=== ${name} (at most ${seconds} s; ${since(began)} s so far, load ${load()})`);
  const from = Date.now();
  let timer, outcome = "ok";
  try {
    const late = new Promise((_, fail) => timer = setTimeout(fail, seconds * 1000, new Error(`not done after ${seconds} s`)));
    return await Promise.race([work(), late]);
  } catch (error) {
    outcome = optional && !hung(error) ? "no" : "FAILED";
    if (outcome === "FAILED") problems.push(`${name}: ${error.message}`);
    console.log(`${outcome === "no" ? "Not possible" : "FAILED"}: ${error.message}`);
    if (ends(error)) throw error;
  } finally {
    clearTimeout(timer);
    times.push(`${since(from).padStart(6)} s  ${outcome.padEnd(6)}  ${name}`);
  }
}

const runFile = promisify(execFile);
async function output(command, args, seconds = 30) {
  const { stdout, stderr } = await runFile(command, args, { timeout: seconds * 1000, killSignal: "SIGKILL", maxBuffer: 50e6 });
  return (stdout || stderr).trim();
}
/** Prints what a command says. A command that fails is only information. */
async function show(command, args, seconds, lines = Infinity) {
  try {
    console.log((await output(command, args, seconds)).split("\n").slice(-lines).join("\n"));
  } catch (error) {
    console.log(`${command} ${args.join(" ")}: ${error.message.slice(0, 1000)}`);
  }
}
/** Runs a command and lets it write to the log while it works. */
function stream(command, args, seconds) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: "inherit", timeout: seconds * 1000, killSignal: "SIGKILL" });
    child.on("error", fail);
    child.on("exit", (code, signal) => code === 0 ? done() : fail(new Error(signal ? `stopped after ${seconds} s` : `exit ${code}`)));
  });
}
const busiest = async () => console.log((await output("ps", ["-Ao", "pcpu,pmem,comm", "-r"]).catch(error => error.message)).split("\n").slice(0, 12).join("\n"));

/** The load of the machine and how much memory is left: the standard Mac has little of both. */
async function health() {
  const memory = await output("memory_pressure", ["-Q"], 10).then(text => text.match(/free percentage: (\d+%)/)[1], () => "?");
  const swap = await output("sysctl", ["-n", "vm.swapusage"], 10).then(text => text.match(/used = (\S+)/)[1], () => "?");
  return `load ${load()}, memory free ${memory}, swap used ${swap}`;
}

async function chooseDevice() {
  const [, xcode] = (await output("xcodebuild", ["-version"], 60)).match(/Xcode ([\d.]+)/);
  const { devices } = JSON.parse(await output("xcrun", ["simctl", "list", "-j", "devices", "available"], 60));
  const version = text => text.split(".").reduce((sum, part, i) => sum + part / 100 ** i, 0);
  const found = Object.entries(devices).flatMap(([runtime, list]) => {
    const [, ios] = runtime.match(/SimRuntime\.iOS-([\d-]+)$/) ?? [];
    const device = ios && list.find(device => device.name === DEVICE);
    return device ? [{ ...device, ios: ios.replaceAll("-", ".") }] : [];
  }).sort((a, b) => version(b.ios) - version(a.ios));
  // The newest system that the selected Xcode knows.
  const chosen = found.find(device => version(device.ios) <= version(xcode)) ?? found.at(-1);
  if (!chosen) throw new Error(`no ${DEVICE} among the simulators`);
  console.log(`Chosen: ${chosen.name}, iOS ${chosen.ios}, ${chosen.udid}, ${chosen.state} (Xcode ${xcode}; there are ${found.map(d => d.ios).join(", ")})`);
  return chosen;
}

// What the page server answers itself: the watched game, the probe pages and the reports.
function pages(reports, missing) {
  const html = readFileSync(join(ROOT, "dist", "index.html"), "utf8");
  const watched = page => {
    if (!page.includes("<head>")) throw new Error("the page has no <head> to put the watching script in");
    return page.replace("<head>", () => `<head><script>(${watch})(true)</script>`);
  };
  const game = watched(html);
  return (request, response) => {
    const { pathname, searchParams } = new URL(request.url, "http://localhost");
    response.on("finish", () => response.statusCode >= 400 && missing.add(`${response.statusCode} ${pathname}`));
    const send = body => response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(body);
    if (pathname === "/dynasty-reborn/report") {
      let body = "";
      request.setEncoding("utf8").on("data", part => body += part).on("end", () => {
        reports.push(JSON.parse(body));
        response.writeHead(204).end();
      });
    } else if (pathname === "/dynasty-reborn/") send(game);
    else if (pathname === "/dynasty-reborn/probe.html") send(watched(probePage(searchParams.has("plain"))));
    else return false;
    return true;
  };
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

async function startSession(device) {
  for (let i = 0; ; i++) {
    try { await request("GET", "/status", undefined, 5); break; }
    catch (error) { if (i === 20) throw new Error(`safaridriver does not answer: ${error.message}`); }
    await sleep(500);
  }
  const wanted = { browserName: "Safari", platformName: "iOS", "safari:useSimulator": true };
  // The second try names the device in another way, in case the first is what Safari did not like.
  const tries = [{ ...wanted, "safari:deviceUDID": device.udid }, { ...wanted, "safari:deviceName": device.name, "safari:platformVersion": device.ios }];
  let failure;
  for (const [i, alwaysMatch] of tries.entries()) {
    try {
      const { sessionId, capabilities } = await request("POST", "/session", { capabilities: { alwaysMatch } }, 90);
      console.log(`Session at try ${i + 1}: ${JSON.stringify(capabilities)}`);
      return sessionId;
    } catch (error) {
      console.log(`Try ${i + 1}, ${JSON.stringify(alwaysMatch)}: ${error.message}`);
      failure = error;
      await sleep(3000);
    }
  }
  throw failure;
}

// Safari's remote control. Points are those of the page, as in the bench.
function safari(session, url) {
  const call = (method, path, body, seconds) => request(method, `/session/${session}${path}`, body, seconds);
  const run = expression => call("POST", "/execute/sync", { script: `return ${expression};`, args: [] });
  async function until(expression, seconds = 20) {
    for (const end = Date.now() + seconds * 1000; !await run(expression); await sleep(300)) {
      if (Date.now() > end) throw new Error(`still not true after ${seconds} s: ${expression}`);
    }
  }
  const move = ({ x, y }, duration = 0) => ({ type: "pointerMove", duration, origin: "viewport", x: Math.round(x), y: Math.round(y) });
  const down = { type: "pointerDown", button: 0 }, up = { type: "pointerUp", button: 0 };
  const pause = duration => ({ type: "pause", duration });
  const along = (from, to, ms = 300, steps = 10) => Array.from({ length: steps }, (_, i) =>
    move({ x: from.x + (to.x - from.x) * (i + 1) / steps, y: from.y + (to.y - from.y) * (i + 1) / steps }, ms / steps));
  async function fingers(...each) {
    const actions = each.map((actions, i) => ({ type: "pointer", id: `finger${i + 1}`, parameters: { pointerType: "touch" }, actions }));
    await call("POST", "/actions", { actions });
    await call("DELETE", "/actions");
  }
  let loads = 0;
  return {
    call, run, until,
    async load(path) {
      await call("POST", "/url", { url: `${url}${path}${path.includes("?") ? "&" : "?"}load=${++loads}` });
      await until("document.readyState === 'complete' && !!window.probe");
    },
    async screenshot(file) {
      writeFileSync(file, Buffer.from(await call("GET", "/screenshot"), "base64"));
    },
    tap: at => fingers([move(at), down, pause(50), up]),
    doubleTap: at => fingers([move(at), down, pause(50), up, pause(80), down, pause(50), up]),
    hold: (at, ms) => fingers([move(at), down, pause(ms), up]),
    drag: (from, to) => fingers([move(from), down, ...along(from, to), up]),
    pinch(at, fromGap, toGap) {
      const side = sign => {
        const from = point(at.x + sign * fromGap / 2, at.y), to = point(at.x + sign * toGap / 2, at.y);
        return [move(from), down, ...along(from, to), up];
      };
      return fingers(side(-1), side(1));
    },
  };
}

/** A picture of the whole screen, with the status bar and Safari's own bars. */
async function screenPicture(udid, name) {
  const file = join(OUT, `${name}.png`);
  await output("xcrun", ["simctl", "io", udid, "screenshot", file], 45);
  console.log(`Picture ${name}: ${lookAt(file).line}`);
}

const printEnvironment = environment => Object.entries(environment).forEach(([key, value]) => console.log(`  ${key}: ${value}`));

// ---------------------------------------------------------------------------------------------------------------------
// The watchdog, a process of its own. It stops the simulator and safaridriver before they can take the job with them.

const HIGH_LOAD = 400;   // booting alone can reach a few hundred for a while; staying above this never ended well

async function killSimulator() {
  // First without asking anybody: a stalled machine may never answer simctl.
  await show("pkill", ["-9", "-f", "launchd_sim"], 20);
  await show("pkill", ["-9", "safaridriver"], 20);
  await show("xcrun", ["simctl", "shutdown", "all"], 40);
}

async function watchdog() {
  const note = text => appendFileSync(WATCHLOG, `${new Date().toISOString().slice(11, 19)} ${text}\n`);
  await show("sudo", ["-n", "renice", "-15", "-p", String(process.pid)], 10);
  let last = Date.now(), high = 0;
  for (let round = 0; ; round++) {
    await sleep(5000);
    const late = Date.now() - last - 5000, from = Date.now();
    await output("/usr/bin/true", [], 60).catch(() => {});
    const answer = Date.now() - from;
    high = loadavg()[0] > HIGH_LOAD ? high + 1 : 0;
    const why = answer > 15_000 ? `a command took ${answer} ms`
      : late > 30_000 ? `the watchdog woke ${late} ms late`
      : high >= 36 ? `the load stayed above ${HIGH_LOAD} for three minutes`
      : Date.now() > DEADLINE + 20_000 ? "the time of the trial is over" : "";
    if (round % 3 === 0 || why) note(`${await health()}, a command takes ${answer} ms`);
    last = Date.now();
    if (why) {
      note(`STOPPED the simulator and safaridriver: ${why}`);
      await killSimulator();
      return;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The parts of the trial

async function list() {
  spawn(process.execPath, [process.argv[1], "watch"], { detached: true, stdio: "ignore" }).unref();
  await step("versions", 60, async () => {
    console.log(`Runner image ${process.env.ImageOS} ${process.env.ImageVersion}, Node ${process.version}, `
      + `${cpus().length} cores, ${(totalmem() / 2 ** 30).toFixed(0)} GB`);
    await show("sw_vers", []);
    await show("xcode-select", ["-p"]);
    await show("xcodebuild", ["-version"], 40);
    await show("safaridriver", ["--version"]);
    await show("mdutil", ["-s", "/"], 10);
  });
  await step("list the simulators", 150, async () => {
    await show("xcrun", ["simctl", "list", "runtimes"], 60);
    await show("xcrun", ["simctl", "list", "devices", "available"], 40);
    const { name, udid, ios } = await chooseDevice();
    keep({ name, udid, ios });
  }, { ends: () => true });
  await step("what runs before the simulator", 30, busiest);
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

async function boot() {
  const { udid } = state;
  await step("lighten the load", 60, async () => {
    await show("xcrun", ["simctl", "shutdown", "all"], 30);
    quiet(udid);
    // The runner's own programs go first, so that they can still report when the simulator takes the machine.
    const runner = (await output("pgrep", ["-f", "Runner\\.(Listener|Worker)"], 10).catch(() => "")).split("\n").filter(Boolean);
    if (runner.length) await show("sudo", ["-n", "renice", "-15", "-p", ...runner], 10);
  });
  try {
    // Boots and reports its progress until the system is up.
    await step("boot", 300, () => stream("xcrun", ["simctl", "bootstatus", udid, "-b"], 299), { ends: () => true });
  } catch (error) {
    await busiest();
    await killSimulator();
    throw error;
  }
  await step("animations off", 20, () =>
    show("xcrun", ["simctl", "spawn", udid, "defaults", "write", "com.apple.Accessibility", "ReduceMotionEnabled", "-bool", "true"], 15), { optional: true });
  await step("services left out", 30, async () => {
    const running = (await output("xcrun", ["simctl", "spawn", udid, "launchctl", "list"], 25)).split("\n")
      .filter(line => NOT_NEEDED.includes(line.split("\t")[2]) && !line.startsWith("-"));
    console.log(`Running although left out: ${running.map(line => line.split("\t")[2]).join(", ") || "none"}`);
  }, { optional: true });
  // Does the storm after the boot end? The next steps need a machine that answers.
  // A minute at most, and less after a slow boot: the last six minutes belong to Safari.
  await step("wait for a calmer machine", 80, async () => {
    const end = Math.min(Date.now() + 60_000, DEADLINE - 360_000);
    while (Date.now() < end && loadavg()[0] > 12) {
      console.log(await health());
      await sleep(10_000);
    }
  });
  await step("processes after the boot", 30, busiest);
}

async function withServer(work) {
  const reports = [], missing = new Set();
  const server = await serveDist(pages(reports, missing));
  try {
    await work(server.url, reports);
  } finally {
    for (const report of reports) if (report.error) console.log(`Reported by a page: ${report.error}`);
    // Safari also asks for icons outside the folder of the game. Only what is missing inside it is a fault.
    for (const line of missing) {
      console.log(`Not found by the server: ${line}`);
      if (line.includes("/dynasty-reborn/")) problems.push(`missing file: ${line}`);
    }
    await server.close();
  }
}

const open = () => withServer(async (url, reports) => {
  await step("open the game in Safari, without remote control", 120, async () => {
    await output("xcrun", ["simctl", "openurl", state.udid, url], 40);
    const end = Date.now() + 70_000;
    while (!reports.some(report => report.environment)) {
      if (Date.now() > end) throw new Error("the page has not reported back: did Safari load it?");
      await sleep(500);
    }
    printEnvironment(reports.find(report => report.environment).environment);
    const errors = reports.flatMap(report => report.error ?? []);
    if (errors.length) throw new Error(`errors in the page:\n${errors.join("\n")}`);
  });
  await step("picture of Safari", 40, () => screenPicture(state.udid, "iphone-safari"));
});

async function remote() {
  await step("start the remote control", 210, async () => {
    // Safari as it was left by the step before could be in the way.
    await show("xcrun", ["simctl", "terminate", state.udid, "com.apple.mobilesafari"], 20);
    await show("sudo", ["-n", "safaridriver", "--enable"], 20);
    // It stays for the next steps, so it must not hold on to this one's output.
    const log = openSync(DRIVERLOG, "a");
    const driver = spawn("safaridriver", ["--diagnose", "-p", String(DRIVER_PORT)], { detached: true, stdio: ["ignore", log, log] });
    driver.on("error", error => console.log(`safaridriver: ${error.message}`));
    driver.unref();
    keep({ session: await startSession(state) });
  });
}

async function pageErrors(browser, name) {
  const [errors, warnings] = await browser.run("[probe.errors, probe.warnings]");
  for (const warning of warnings) console.log(`Warning of the page: ${warning}`);
  if (errors.length) throw new Error(`errors in the ${name} page:\n${errors.join("\n")}`);
}

async function gestures(browser, page) {
  const chromium = existsSync(BENCH) ? JSON.parse(readFileSync(BENCH, "utf8")) : {};
  if (!existsSync(BENCH)) console.log("\nNo bench.json, so there is nothing to compare with.");
  for (const gesture of page.gestures) {
    const name = `${page.name}: ${gesture}`;
    const optional = gesture !== "tap" && gesture !== "drag";   // the trial is about these two
    await step(name, 40, async () => {
      const result = await play({ ...browser, load: () => browser.load(page.path) }, gesture);
      console.log(`  iPhone     ${describeResult(result)}`);
      if (chromium[name]) console.log(`  Chromium   ${describeResult(chromium[name])}\n  ${differences(result, chromium[name])}`);
      await pageErrors(browser, page.name);
      // A long press may open a menu that no event tells of.
      if (page.path && /long|pinch/.test(gesture)) await screenPicture(state.udid, `iphone-${name.replace(/[^a-z0-9]+/g, "-")}`);
      // A pinch on a guarded page may reach it in another form, but something has to.
      if (!result.events.length) throw new Error("the page got nothing from the fingers");
    }, { optional, ends: hung });
  }
}

const game = () => withServer(async url => {
  const browser = safari(state.session, url);
  await step("the game", 70, async () => {
    await browser.load("");
    await sleep(3000);
    printEnvironment(await browser.run("probe.environment()"));
    await browser.screenshot(join(OUT, "iphone-game.png"));
    console.log(`Picture iphone-game: ${lookAt(join(OUT, "iphone-game.png")).line}`);
    await screenPicture(state.udid, "iphone-game-screen");
    // As in checks/page-opens.mjs: only the canvas, so that the title cannot pass for a drawing.
    await browser.run("document.head.insertAdjacentHTML('beforeend', '<style>body * { visibility: hidden !important } "
      + "canvas { visibility: visible !important } html, body { background: #ff00ff !important }</style>')");
    let drawn, line;
    for (const end = Date.now() + 20_000; !drawn && Date.now() < end;) {
      await sleep(1000);
      await browser.screenshot(join(OUT, "iphone-canvas.png"));
      const found = lookAt(join(OUT, "iphone-canvas.png"));
      const bare = found.main.find(group => group.color === "#ff00ff")?.share ?? 0;
      drawn = found.main.length >= 2 && found.main[0].share <= 0.97 && bare < 0.5;
      line = found.line;
    }
    console.log(`Picture iphone-canvas: ${line}`);
    await pageErrors(browser, "game");
    if (!drawn) throw new Error(`the canvas shows no drawing: ${line}`);
  }, { ends: hung });
  await gestures(browser, PAGES[0]);
});

const probes = () => withServer(async url => {
  const browser = safari(state.session, url);
  for (const page of PAGES.slice(1)) await gestures(browser, page);
  await step("end the session", 20, () => browser.call("DELETE", ""), { optional: true });
});

async function diagnose() {
  const { udid } = state;
  await busiest();
  for (const file of [WATCHLOG, DRIVERLOG]) {
    if (existsSync(file)) console.log(`${file}\n${readFileSync(file, "utf8").split("\n").slice(-40).join("\n")}`);
  }
  await show("ls", ["-lt", join(homedir(), "Library/Logs/DiagnosticReports")], 10, 30);
  const logs = join(homedir(), "Library/Logs/com.apple.WebDriver");
  if (existsSync(logs)) {
    const files = readdirSync(logs, { recursive: true }).map(name => join(logs, name)).filter(file => statSync(file).isFile());
    const newest = files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
    if (newest) console.log(`${newest}\n${readFileSync(newest, "utf8").split("\n").slice(-60).map(line => line.slice(0, 300)).join("\n")}`);
  }
  if (udid) {
    const errors = 'process CONTAINS "WebKit" OR process == "MobileSafari" OR process == "webinspectord"';
    await show("xcrun", ["simctl", "spawn", udid, "log", "show", "--last", "3m", "--style", "compact",
      "--predicate", `(${errors}) AND (messageType == error OR messageType == fault)`], 40, 40);
  }
}

// ---------------------------------------------------------------------------------------------------------------------

const PARTS = {   // name: the most seconds it may take, and what it does
  list: [220, list],
  boot: [450, boot],
  open: [130, open],
  remote: [220, remote],
  game: [150, game],
  probes: [220, probes],
  diagnose: [80, diagnose],
};

/** What the watchdog has written since the last part. */
function watched() {
  const lines = existsSync(WATCHLOG) ? readFileSync(WATCHLOG, "utf8").split("\n").filter(Boolean) : [];
  const news = lines.slice(state.seen ?? 0);
  keep({ seen: lines.length });
  return news;
}

async function runPart(name) {
  const [most, work] = PARTS[name];
  mkdirSync(OUT, { recursive: true });
  if (existsSync(STATE)) state = JSON.parse(readFileSync(STATE, "utf8"));
  // What there is to know after a failure gets a moment, even when the time is up.
  const seconds = Math.max(Math.min(most, Math.round((DEADLINE - Date.now()) / 1000)), name === "diagnose" ? 30 : 0);
  let finishing;
  const finish = () => finishing ??= (async () => {
    const news = watched();
    if (news.length) console.log(`\n=== Watchdog\n${news.join("\n")}`);
    for (const line of news) if (line.includes("STOPPED")) problems.push(line);
    console.log(`\n=== Times, ${since(began)} s in all\n${times.join("\n")}`);
    console.log(problems.length ? `\n=== ${problems.length} problems\n${problems.join("\n")}` : "\nNo problems.");
    const end = `${problems.length ? "FAILED" : "ok"} after ${since(began)} s, ${await health()}`;
    console.log(`The machine at the end of "${name}": ${end}`);
    // A note on the run itself, which may still be there when the log is not.
    const text = [end, ...problems].join("\n").slice(0, 600).replaceAll("%", "%25").replaceAll("\n", "%0A");
    console.log(`::notice title=iPhone ${name}::${text}`);
    // On a Mac, what goes into a pipe is written later. Leaving at once would cut the summary off.
    process.stdout.write("", () => process.exit(problems.length ? 1 : 0));
  })();
  console.log(`Part "${name}", at most ${seconds} s. The machine: ${await health()}`);
  if (seconds <= 0) {
    problems.push(`no time left for "${name}"`);
    return finish();
  }
  setTimeout(async () => {
    problems.push(`${current}: the limit of ${seconds} s for "${name}" was reached`);
    await busiest();
    // A boot that ran out of time would go on by itself.
    if (name === "boot") await killSimulator();
    await finish();
  }, seconds * 1000).unref();
  try {
    await work();
  } catch (error) {
    // A step that failed has noted itself already.
    if (!problems.length) problems.push(`${current}: ${error.stack}`);
  }
  await finish();
}

const asked = process.argv[2];
if (asked === "bench") await bench();
else if (asked === "watch") await watchdog();
else if (PARTS[asked]) await runPart(asked);
else throw new Error(`There is no part "${asked}": bench, ${Object.keys(PARTS).join(", ")}`);
