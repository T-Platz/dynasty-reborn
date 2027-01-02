// npm run check [-- --live]
// Runs every file in checks/ in parallel and prints one line per check, with the problems of a failed one below it.
// A check fails if it throws, takes more than a minute or one of its phones has a problem. See phone.mjs.
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { openPhone, ROOT } from "./phone.mjs";

const LIMIT = 60_000;
const live = process.argv.includes("--live");

async function run(file) {
  const phones = [], problems = [], start = Date.now();
  async function open(options) {
    const phone = await openPhone({ ...options, live });
    phones.push(phone);
    return phone;
  }
  try {
    const { default: check } = await import(pathToFileURL(join(ROOT, "checks", file)));
    const late = sleep(LIMIT, null, { ref: false }).then(() => { throw new Error(`not done after ${LIMIT / 1000} s`); });
    await Promise.race([check(open), late]);
  } catch (error) {
    problems.push(error.message);
  }
  for (const phone of phones) problems.unshift(...await phone.close());
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  const lines = [`${problems.length ? "FAIL" : "ok  "}  ${file.replace(".mjs", "")}  ${seconds} s`];
  for (const problem of new Set(problems)) lines.push(`      ${problem.replaceAll("\n", "\n      ")}`);
  console.log(lines.join("\n"));
  return problems.length === 0;
}

const waiting = readdirSync(join(ROOT, "checks")).filter(file => file.endsWith(".mjs"));
const passed = [];
// One check per processor core: drawing 3D without a graphics card needs them.
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  while (waiting.length) passed.push(await run(waiting.shift()));
}));
process.exit(passed.every(Boolean) ? 0 : 1);
