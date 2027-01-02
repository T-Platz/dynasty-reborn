# Dynasty Reborn

A single-player mobile browser game in low-poly 3D: a growing medieval island town with idle production and prestige.

**Read [vault/index.md](vault/index.md) first,** then only the vault files your task needs. It holds the design, the reasons and the current status.

## Commands

- `npm run dev` starts the game, `npm test` runs the tests
- `npm run build` checks types and builds
- `npm run shot` then opens the build as an iPhone 18 Pro, as installed app and as Safari tab, and saves a picture of each in `screenshots/`. `npm run shot demos/name.html` does the same for a demo page.
- `npm run check` runs every file in `checks/` with touch input (real fingers in Chromium, pointer events in WebKit on GitHub), `npm run check -- name` only those with `name` in their file name. How to write one: top of `scripts/phone.mjs`.
- `npm run shot -- --live` and `npm run check -- --live` use the published page
- `npm run map -- 42` prints the island of seed 42 as text
- `node scripts/run.mjs file.ts` runs the function `run(args)` of a TypeScript file in Node

## Rules

- **Scope:** no accounts, server or online features. Must work offline. Mechanics may be inspired by other games; names, text, art and numbers are our own.
- **Phone first:** portrait, one-handed, readable on a small screen. The iPhone 18 Pro is the main device for tests. Menus in HTML/CSS.
- **Code:** TypeScript. Kit files of the plugin in `src/kit/` stay JavaScript.
- **Data apart from 3D:** buildings, recipes and balance numbers live in data files. Economy code never imports Three.js and has tests.
- **Paths are relative,** because the game runs in a subfolder on GitHub Pages.
- **Models:** low-poly by Quaternius and Kenney only, as GLB in `public/models`, each listed in `models.json` with maker, license and source. Use the Mint plugin (threejs-game, free-3d-models). If mint.gg is blocked: github.com/mintdotgg/free-low-poly-models.
- **Budget:** under 150 draw calls and 300,000 triangles. Instance repeated objects, make light versions of heavy models.

## Workflow

- **Coordinator and subagents:** the first version is cut into items in [vault/plan.md](vault/plan.md). Subagents build and review them, the main session coordinates and merges. All follow [vault/plan/how-we-work.md](vault/plan/how-we-work.md).
- For a new step, show a short plan and wait for an OK. Merging to `main` publishes the game and needs an OK each time.
- Test the local build. Use the published page only for a last look after a merge.
- Before every commit: `npm test`, `npm run build`, `npm run check`, `npm run shot`, and look at the picture.
- Update the vault in the same commit as the change it describes. Add new files to its index. Numbers stay in the data files; the vault links to them.
- In the vault, "Proposal" means not agreed. Don't build it as if it were decided.
