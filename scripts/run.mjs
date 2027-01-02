// node scripts/run.mjs file.ts [args]
// Runs a TypeScript file of the project in Node, through Vite. The file exports run(args), which returns
// { text?, files? } or nothing, maybe as a promise. The text is printed. `files` maps paths, counted from the
// project folder, to their content; they are saved.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { createServer } from "vite";
import { ROOT } from "./phone.mjs";

const [file, ...args] = process.argv.slice(2);
if (!file) throw new Error("Which file? node scripts/run.mjs file.ts [args]");
const vite = await createServer({
  root: ROOT, appType: "custom", logLevel: "error",
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { run } = await vite.ssrLoadModule(`/${relative(ROOT, resolve(file))}`);
  const { text, files = {} } = (await run(args)) ?? {};
  if (text) console.log(text);
  for (const [path, content] of Object.entries(files)) {
    const target = resolve(ROOT, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    console.log(`Saved: ${path}`);
  }
} finally {
  await vite.close();
}
