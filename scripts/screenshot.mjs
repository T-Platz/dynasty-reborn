// npm run shot [page] [-- --live]
// Saves one picture per mode of the bench in screenshots/ and fails on any problem.
// Without a page it takes the game (run `npm run build` first). Example: npm run shot demos/camera.html
import { basename, join } from "node:path";
import { openPhone, ROOT } from "./phone.mjs";

const args = process.argv.slice(2);
const live = args.includes("--live");
const path = args.find(arg => !arg.startsWith("--")) ?? "";
const name = path ? basename(path.split("?")[0], ".html") : "game";

async function shoot(mode) {
  const phone = await openPhone({ mode, path, live });
  const picture = `screenshots/${name}-${mode}.png`;
  const problems = [];
  try {
    await phone.page.waitForLoadState("networkidle");
    if (!path) await phone.page.waitForSelector("canvas");
    await phone.page.waitForTimeout(1500);
    await phone.page.screenshot({ path: join(ROOT, picture) });
    console.log(`Picture: ${picture}`);
  } catch (error) {
    problems.push(error.message);
  }
  return [...await phone.close(), ...problems];
}

const problems = new Set((await Promise.all(["app", "safari"].map(shoot))).flat());
if (problems.size) {
  console.error([...problems].join("\n"));
  process.exit(1);
}
console.log("No problems.");
