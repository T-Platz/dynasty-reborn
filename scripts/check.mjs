// npm run check [-- name] [-- --live]
// Runs the files in checks/ in parallel and prints one line per check at the end, with the problems of a failed one
// below it. `name` picks the checks with it in their file name. See phone.mjs.
import { AsyncLocalStorage } from "node:async_hooks";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { openPhone, ROOT } from "./phone.mjs";

const LIMIT = 60_000;
const args = process.argv.slice(2);
const live = args.includes("--live");
const name = basename(args.find(arg => !arg.startsWith("--")) ?? "");

const checks = readdirSync(join(ROOT, "checks"))
  .filter(file => file.endsWith(".mjs") && file.includes(name))
  .map(file => ({ file, problems: [], seconds: undefined }));
if (name && !checks.length) {
  console.error(`No check has "${name}" in its name.`);
  process.exit(1);
}

// An error that nobody catches, mostly after a forgotten `await`, must not end the run.
// Node keeps track of the check it comes from.
const current = new AsyncLocalStorage();
const elsewhere = { file: "(no check)", problems: [], seconds: "0.0" };
const message = error => String(error?.message ?? error);
for (const event of ["unhandledRejection", "uncaughtException"]) {
  process.on(event, error => (current.getStore() ?? elsewhere).problems.push(`not caught, is an await missing? ${message(error)}`));
}

// Only at the very end, because such an error can arrive after its check is done.
process.on("exit", () => {
  for (const { file, problems, seconds } of [...checks, ...(elsewhere.problems.length ? [elsewhere] : [])]) {
    if (seconds === undefined) problems.push("did not run to the end");
    if (problems.length) process.exitCode = 1;
    console.log(`${problems.length ? "FAIL" : "ok  "}  ${file.replace(".mjs", "")}  ${seconds ?? "?"} s`);
    for (const problem of new Set(problems)) console.log(`      ${problem.replaceAll("\n", "\n      ")}`);
  }
});

async function run(check) {
  const phones = [], began = Date.now();
  let over = false;
  function open(options) {
    // A check that ran out of time goes on by itself. It must not start more browsers.
    if (over) throw new Error("open() after the end of the check");
    const phone = openPhone({ ...options, live });
    phones.push(phone);
    return phone;
  }
  let timer;
  const late = new Promise((_, fail) => timer = setTimeout(fail, LIMIT, new Error(`not done after ${LIMIT / 1000} s`)));
  async function load() {
    const module = await import(pathToFileURL(join(ROOT, "checks", check.file)));
    await module.default(open);
  }
  try {
    await Promise.race([load(), late]);
  } catch (error) {
    check.problems.push(message(error));
  }
  clearTimeout(timer);
  over = true;
  for (const opening of phones) {
    // Without `await`, the check does not see why a phone did not open.
    const phone = await opening.catch(error => void check.problems.push(message(error)));
    if (phone) check.problems.unshift(...await phone.close());
  }
  check.seconds = ((Date.now() - began) / 1000).toFixed(1);
}

const waiting = [...checks];
// One check per processor core: drawing 3D without a graphics card needs them.
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  while (waiting.length) {
    const check = waiting.shift();
    await current.run(check, () => run(check));
  }
}));
// The process ends by itself when nothing is left to do. Something left behind must not keep it open.
// If no check has failed, that is a failure of its own. Otherwise it is most likely what the failed one left.
setTimeout(() => {
  if (checks.every(check => !check.problems.length)) elsewhere.problems.push("something was still running 5 s after the last check: is an await missing, or a timer not cleared?");
  process.exit();
}, 5000).unref();
