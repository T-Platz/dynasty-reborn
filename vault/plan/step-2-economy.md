# Step 2: the economy without 3D

**Goal:** the whole game works without a picture. At the end, a simulated player builds a town for several days, and the project owner sees how it grows.

Waves: **1** 2.1, 2.3 · **2** 2.2, 2.4 to 2.9 · **3** 2.10, 2.11 · **4** 2.12, 2.13 · **5** 2.14 · **6** 2.15

## 2.1 Test bench for the iPhone 18 Pro

**Needs** nothing · **Files** `scripts/phone.mjs`, `scripts/screenshot.mjs`, `scripts/check.mjs`, `scripts/run.mjs`, `checks/page-opens.mjs`, `tsconfig.json`, `package.json`, `CLAUDE.md` (commands)

Every later item proves its work with this bench.

**Do**
- `openPhone()` opens a page in Chromium as an iPhone 18 Pro: 402 points wide, 3 pixels per point, touch. Two modes:
  - **app:** the installed game, 874 points high, with the areas of notch (62) and home bar (34). Chromium can imitate them with `Emulation.setSafeAreaInsetsOverride`.
  - **safari:** a browser tab with all its bars, 681 points high, without these areas.
- It serves `dist` from a subfolder, as GitHub Pages does. Pages in `demos/` come from the Vite dev server.
- Real touch input: `tap`, `hold`, `drag`, `pinch`, `doubleTapDrag`.
- Errors in the console, failed requests and requests to other servers make a check fail.
- `npm run shot` takes an optional page and saves one picture per mode. `npm run check` runs everything in `checks/` in parallel and prints one line per check. With `--live` both use the published page.
- Several agents test at the same time, so every server takes a free port.
- `scripts/run.mjs` loads a TypeScript file of the project in Node, through Vite's `ssrLoadModule`, and calls its `run(args)`. It prints the text and saves the files that this function returns. So the map (2.9) and the simulated player (2.14) need no extra package.
- Types are also checked in `scripts/` and `demos/`.

**Not here:** Safari's engine (2.2).

**Done when**
- The two pictures have 1206 × 2622 and 1206 × 2043 pixels.
- A page with an error, a missing file or a foreign request makes the check fail, each shown once.
- `npm run check` takes less than 10 seconds.

## 2.2 Safari's engine on GitHub

**Needs** 2.1 · **Files** `.github/workflows/deploy.yml`, `scripts/phone.mjs`

iPhones use Safari's engine, WebKit. It is not available where we develop, but GitHub can install it.

**Do**
- A job `phone` on every push installs Playwright with WebKit, in the same version as on our side and not as a package of the project. It runs `npm run check` with WebKit and keeps the pictures for a week.
- Real touch input does not exist there. The touch helpers send pointer events instead.
- Publishing waits for this job.

**Done when** (the coordinator pushes and passes on the log)
- The job is green and its pictures show the same as ours.
- A check that is broken on purpose turns it red.

## 2.3 Shared types and data files

**Needs** nothing · **Files** `src/data/goods.ts`, `src/data/buildings.ts`, `src/data/rules.ts`, `src/island/types.ts`, `src/economy/types.ts`, `src/layers.test.ts`, tests beside the files · **Read** [buildings](../buildings.md), [population](../population.md), [resources](../resources-and-chains.md)

Everybody else builds on this. It contains types and numbers, no rules.

**Do**
- Put the types of the [contract](../architecture.md) for data, island and economy into code, with the same names.
- Fill the data files with plausible first numbers for the seven buildings, ranges, milestones, yard size, tapping, taxes, needs, land price, starting gold and the share of the price that comes back on removal (0.5). Each number gets a short comment that says what it does. Balance comes later (2.15).
- **Guard test:** the pure parts import neither Three.js nor `game`, `view` or `ui`, and do not use `Date`, `Math.random`, `window`, `document` or storage.
- **Data test:** every good is made by exactly one building, every ingredient exists, prices grow, and a storehouse adds room for at least 5 minutes of its own collecting.
- **Vault:** link the data files from the three pages above.

**Done when**
- Types and tests pass. The report shows that a wrong import makes the guard fail.

## 2.4 Levels and prices

**Needs** 2.3 · **Files** `src/economy/levels.ts`, `src/economy/prices.ts`, tests

**Do**
- `effect(level)`: 1 at level 1. Every level adds the same amount, every milestone multiplies. Milestones never end.
- `nextMilestone(level)` and `goals(level)`: the next full ten, then the following milestones, without repeats. Level 35 gives 40, 50 and 100.
- `buildingPrice(type, owned)`. The first house is free.
- `levelPrice(type, from, to)` as a closed formula and `affordableLevels(type, from, gold)`, exact to the level.
- `landPrice(claimed)`, where `claimed` counts the tiles beyond the start area.

**Done when**
- The formula gives the same as adding up single levels.
- In 1,000 random cases, `affordableLevels` never buys one level too many or too few.
- Nothing becomes infinite or "not a number" up to level 2,000.

## 2.5 Who is connected with whom

**Needs** 2.3 · **Files** `src/economy/links.ts`, test

**Do**
- `findLinks(buildings)` returns:
  - for each farm, how many fields touch it. A field counts for every farm it touches.
  - for each producer with an ingredient, the suppliers in range, nearest first
  - for each producer, the storehouses in range
  - for each house, whether a marketplace is in range
  - for each field, whether it touches a farm
- Ranges come from the data files and are counted with `distance`.

**Done when**
- Small drawn layouts test every link exactly at its range and one tile further.
- The order of the buildings does not change the result.
- 200 buildings take less than 5 milliseconds.

## 2.6 Where may I build and claim?

**Needs** 2.3 · **Files** `src/economy/placement.ts`, test · **Read** [buildings](../buildings.md)

**Do**
- `fits(...)` checks in this order: the tile can be built on, it is claimed, it is free, the building's own rule. It returns the first reason that speaks against it.
- `claimable(...)`: can be built on, not claimed yet, touches claimed land.
- `fittingTiles` and `claimableTiles` give the lists for the map.
- Moving follows the same rules. The building's own tile counts as free. Fields stay when their farm moves away; they just have no farm.

**Not here:** prices (2.4) and changing the state (2.11).

**Done when**
- Every reason has a test, on small islands drawn by hand.

## 2.7 Fair sharing

**Needs** 2.3 · **Files** `src/economy/share.ts`, test · **Read** "One second of the economy" in [architecture](../architecture.md)

One helper for every case where several give to several: mills fetch from farms, storehouses collect from yards.

**Do**
- `share(offers, wants, links, move)` works in rounds. Each giver splits what it has among its takers, in proportion to what they still want. Each taker takes at most what it wants, from all givers in the same proportion. It stops when nothing moves any more.
- No new objects in the inner loop. It runs every second, and thousands of times for time away.

**Done when**, in 10,000 random cases
- Nobody gives more than they have or gets more than they want.
- At the end, no giver with goods left is linked to a taker that still wants some.
- Equal takers get equal amounts, in whatever order they are listed.

## 2.8 Save format

**Needs** 2.3 · **Files** `src/economy/save.ts`, test · **Read** "What the first version must prepare" in [prestige](../prestige-and-research.md)

A broken save is the worst that can happen to a player.

**Do**
- `toText(save)` gives one line that can be copied: short prefix, content, check number. So a copy that was cut off is noticed.
- `fromText(text)` checks everything before it accepts it: version, types, known buildings, sensible numbers, one building per tile, buildings only on claimed land. It returns a reason and never throws.
- Old versions are lifted step by step, from version n to n + 1. A made-up version 0 proves it in the test.

**Not here:** the browser's storage (3.1) and the menu (5.1).

**Done when**
- 200 random runs come back exactly as they were.
- 1,000 damaged texts never throw and are never accepted as something else.
- A town with 150 buildings needs less than 15 kilobytes.

## 2.9 Island from a world and a seed

**Needs** 2.1, 2.3 · **Files** `src/island/generate.ts`, `src/data/worlds.ts`, `scripts/map.ts`, `package.json` (one command), test · **Read** [prestige](../prestige-and-research.md) ("World and seed"), [buildings](../buildings.md)

**Do**
- Define what a world is: size, shape, share of hills, forest, rock and beach, and its own fixed pattern. Fill in the first world: a green, gentle island.
- `generateIsland(world, seed)`: the world decides shape and heights. The seed changes them only slightly. The same two always give the same island.
- Every island has 150 to 250 tiles in one piece. All tiles that can be built on are connected with each other. Hills come in groups.
- The start area lies near the middle and has room for a first town: enough plains, and at least two hills for mills.
- If a seed breaks a rule, the next variation of it is tried, always in the same order.
- `npm run map` prints an island as text, for a look without 3D.

**Not here:** shrines, a second world.

**Done when**, for 500 seeds
- Every rule above holds.
- Two seeds share at least 85% of their tiles but are never the same.
- One island takes less than 20 milliseconds.

## 2.10 One second of the economy ⚠

**Needs** 2.4, 2.5, 2.7 · **Files** `src/economy/rates.ts`, `src/economy/tick.ts`, tests · **Read** "One second of the economy" in [architecture](../architecture.md), [resources](../resources-and-chains.md), [population](../population.md)

The heart of the game.

**Do**
- `rates.ts` is the only place that multiplies: base number, level, fields, tapping, and later renown, research and shrines. It gives output, yard size, collecting power, store limits and residents.
- `prepare(run, forever)` combines links and rates. `tick(run, ready, flows)` plays exactly one second in the order given in the architecture.
- `flows` notes what the overview (2.13) needs: for each building, what it could make, made, wanted and got; for each storehouse, what it collected; for each good, what was made and used. The object is reused.

**Done when**
- One test per sentence of the rules: neighbors first, then the store; no storehouse in range means no store; a full yard stops the producer; an overloaded storehouse slows all its producers equally; too little bread is shared equally; a house without marketplace eats nothing but pays the base tax; what lies above a limit that shrank stays until it is used.
- Nothing appears or disappears: goods made = goods used + change in stores and yards, in 200 random towns over one hour.
- No stock and no yard is ever below zero, and none grows above its limit.
- 10,000 seconds with 50 buildings take less than 200 milliseconds.

## 2.11 Everything the player can do

**Needs** 2.4, 2.6 · **Files** `src/economy/actions.ts`, test · **Read** [buildings](../buildings.md)

**Do**
- `newRun(island)`: claimed start area, starting gold, no buildings.
- `act(island, run, action)` for building, moving, removing, upgrading, claiming and tapping. It does everything or nothing, and returns the reason if it does nothing.
- Upgrading several buildings at once always lifts the lowest level first. "max" spends what the gold allows. A fixed goal is only bought if all of it can be paid. Pay each building with one `levelPrice(type, from, to)`: above 2^53 gold, many single prices do not add up exactly.
- Moving is free and keeps the level. Removing gives back a share of what the newest of its kind cost and of what its levels cost. The share is a number in the data files. Goods in its yard are gone.
- Tapping adds seconds of speed-up, up to a limit. Holding does the same continuously. Only farm, mill and bakery can be sped up.

**Done when**
- Every action has a test for success and for each reason against it. After a refusal the run is unchanged.
- 10,000 random actions never lead to negative gold, two buildings on a tile or a building that breaks its rule at the moment it is placed.
- Building, upgrading and removing in any order never brings a profit.
- From any state without gold, a player can get going again.

## 2.12 Time away ⚠

**Needs** 2.10 · **Files** `src/economy/away.ts`, test · **Read** "Time away" in [architecture](../architecture.md)

**Do**
- `advance(run, forever, seconds)` as described there, with all turning points. The numbers of the method (one minute, 1,500 minutes and so on) belong in `away.ts`.
- The report says how long it was, how much gold came in, what was made, and which good ran full or empty first.

**Done when**
- 50 random towns, 8 hours, half of them with running speed-ups and stocks above their limits: gold differs by less than 0.1% from playing every second, each stock by less than 0.1% of its limit.
- A year away takes less than 1 second in each of 300 random towns.
- Going away twice for 4 hours gives the same as once for 8 hours, within the same limits.
- Zero and negative time change nothing.

## 2.13 Overview for the screen

**Needs** 2.10 · **Files** `src/economy/overview.ts`, test · **Read** [resources](../resources-and-chains.md) ("Show the balance")

Everything the screen shows about the economy comes from here. The simulated player uses it too.

**Do**
- Fill the `Overview` of the contract. Numbers per minute are smoothed over `SMOOTHING_SECONDS` so that they do not flicker: `overview` gets the last overview and moves its numbers a step towards the new ones. It keeps no memory of its own.
- One sign per building, the most important one. Signs and the bottleneck must not flicker either. Look at `notCollected` only when a yard is clearly full (`fits` well below `could`): it can hold a speck of rounding. A full store is no problem and gets a calm sign.
- **The bottleneck,** exactly one:
  1. Residents with a marketplace get too little bread: go back along the chain. If goods stay behind in yards, it is *collecting*. If the producers lack an ingredient, look at that one. Otherwise it is *making* this good.
  2. They are fed, but some houses have no marketplace: *marketplace*.
  3. Otherwise there is food to spare: *houses*.

**Done when**
- For each sign and each bottleneck there is a small town that produces exactly this.
- Fixing the named bottleneck raises the gold per minute in at least 9 of 10 random towns.

## 2.14 Simulated player

**Needs** 2.9, 2.11, 2.12, 2.13 · **Files** `src/sim/`, `scripts/sim.ts`, `package.json` (one command), `.gitignore`, test

It plays as a person would, so that we see pace and balance before anything can be seen.

**Do**
- It plays several short sessions a day and is away in between. In a session it can do one thing every two seconds.
- It looks at the bottleneck and takes the cheapest remedy: upgrade, build or claim land. It places sensibly: fields around farms, producers near storehouses with room, houses near marketplaces.
- It does not take a purchase without gain as being stuck. The table counts these purchases.
- Three more kinds of players: one who buys whatever is cheapest, one who also taps all the time, one who stays away for two weeks after the first day.
- `npm run sim` prints a table per session: time, gold per minute, residents, buildings, claimed tiles, bottleneck, purchases, longest wait. It also saves the numbers in `reports/` (not in Git), from which the coordinator draws a chart.

**Done when**
- All four play 3 days on 5 islands without getting stuck.
- One simulated day takes less than 2 seconds.
- The same seed gives the same table.

## 2.15 First balance

**Needs** 2.14 · **Files** the numbers in `src/data/`, `src/sim/pace.test.ts`, [resources](../resources-and-chains.md)

**Do:** change only numbers until the careful player reaches these goals, on all 5 islands.

| Goal | Target |
| --- | --- |
| First bread is eaten | within 3 minutes of playing |
| Longest wait for something useful to buy, first session | 30 seconds |
| Purchases in every later session | at least 5 during the first 2 days |
| Growth slows | from day 3 on, doubling the gold per minute takes more than 12 hours |
| Purchases that change nothing | as few as possible: at the start, one level of what the game names as bottleneck shows no gain in every third case, because the next limit follows right behind it. Report the share and what would help |
| Bottleneck | when it is *making* or *collecting*, neither takes more than 75% of that time |
| Only tapping more | at most 1.5 times as much gold |
| Two weeks away | at most 3 times the gold per minute once everything is spent |

If a goal cannot be reached with numbers alone, report which rule stands in the way.

**Done when**
- A test checks the goals with some margin.
- The vault explains in a few sentences why the numbers are as they are, without repeating them.
- The coordinator shows the project owner a chart of the growing town.
