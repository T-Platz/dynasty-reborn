// Builds nothing itself: run `npm run build` first, then `npm run shot`.
// Opens the finished page at the screen size of an iPhone 18 Pro, from a subfolder as on GitHub Pages, and fails on any error.
// Needs Playwright with Chromium. It is not a dependency of the game: install it globally if it is missing.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require("playwright");
  } catch {
    return require(join(execSync("npm root -g").toString().trim(), "playwright"));
  }
}

const FOLDER = "/dynasty-reborn/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary" };
const server = createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  try {
    if (!path.startsWith(FOLDER)) throw new Error("outside the folder");
    const file = normalize(path.slice(FOLDER.length) || "index.html");
    if (file.startsWith("..")) throw new Error("outside the folder");
    const body = readFileSync(join("dist", file));
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));

const browser = await loadPlaywright().chromium.launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  page.on("pageerror", error => problems.push(error.message));
  page.on("console", message => message.type() === "error" && problems.push(message.text()));
  page.on("response", answer => answer.status() >= 400 && problems.push(`${answer.status()} ${answer.url()}`));
  await page.goto(`http://127.0.0.1:${server.address().port}${FOLDER}`);
  await page.waitForSelector("canvas");
  await page.waitForTimeout(1500);
  mkdirSync("screenshots", { recursive: true });
  await page.screenshot({ path: "screenshots/phone.png" });
} finally {
  await browser.close();
  server.close();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("No errors. Picture: screenshots/phone.png");
