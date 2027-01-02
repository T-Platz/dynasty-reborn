# Reviews

The final feedback for every accepted item, newest step last. "Later" lists what could still be polished. How reviews work: [how-we-work.md](plan/how-we-work.md).

## 2.3 Shared types and data files: 9/10

- **Good:** small and readable. One source for goods and chain order. The guard catches every forbidden import and call that the review tried.
- **Later:** the guard test does not notice `fetch`, `location`, `const { random } = Math` or files that are not `.ts`.
- **Watch in 2.15:** holding a building for 3 seconds already fills its 30 seconds of speed-up, so a busy player could keep many buildings doubled.

## 2.5 Who is connected with whom: 8/10

- **Good:** short, follows the data files, agrees with an independent check of 3,000 random towns.
- **Done while merging:** the tests missed some wrong links, for example only the nearest storehouse being listed. A test was added.
- **Later:** the marketplace is the only building found by its name, because the data has no property for it.

## 2.6 Where may I build and claim?: 9/10

- **Good:** no difference to an independent check of 5,000 random islands. The map list and the single check share the same code.
- **Done while merging:** one test for the order of reasons, and `fittingTiles` also works for a building that is being moved.

## 2.4 Levels and prices: 9/10

- **Good:** no difference to a slow counting loop in 291,000 cases. Buying step by step costs the same as at once.
- **Done while merging:** endless gold would have frozen the game in `affordableLevels`.
- **Later:** the tests compare level prices with their own totals only. An independent sum would be a stronger test.

## 2.7 Fair sharing: 9/10

- **Good:** fair by construction, no matter in which order things are listed. Microseconds per call. The tests noticed all 14 deliberate mistakes.
- **Done while merging:** an endless wish no longer hangs the function.

## Art: icon set

20 sketches, 5 proposals, 1 result. Accepted by the coordinator.

- **Good:** one family, recognizable at 24 points on all three backgrounds.
- **Later:** the town is busy at small size, the ears of the field look a little like feathers, and the clock on "not collected" could be read as a timer.

## 2.8 Save format: 9/10

Accepted after 2 reviews.

- **Good:** 300,000 mangled pastes gave either the right town or a refusal, never a wrong one. A kept save of version 1 guards the format.
- **Round 1 (7/10):** letters such as "é" were damaged, and no test noticed changes to the format.
- **Later:** words right after the save without any punctuation ("DR… thanks") are refused as damaged.
- **Watch out:** a new field that is missing in `toText` gets lost without an error. Every new field needs its own test.

## 2.11 Everything the player can do: 9/10

- **Good:** "max" gives the same levels as a slow reference in 7,300 cases, also with 100 buildings. No way to make a profit in 800,000 steps. The tests noticed all 17 deliberate mistakes.
- **Good to know:** among equally low buildings the older one goes first. The refund is not rounded, so gold can have fractions.
- **Later:** one test with 100 buildings depends on today's balance numbers.

## 2.1 Test bench for the iPhone 18 Pro: 9/10

Accepted after 3 reviews.

- **Good:** real touch input with one and two fingers, safe areas as on the phone, and every error, missing file and request to another server is reported once. Nothing it ignores hides a real failure.
- **Rounds 1 and 2 (7/10 each):** a mistake in one check could end the whole run, and a long press arrived as a tap on a busy page.
- **Good to know:** one shared browser for all checks was measured and is half as fast. On a busy page a hold lasts longer than asked.
- **Later:** installed mode has no `display-mode: standalone`, which matters for the install hint in step 5. A long press here cannot prove that an iPhone shows no system menu.

## 2.9 Island from a world and a seed: 8/10

- **Good:** every rule holds for 500 seeds. A real island with tongues of land, bays and clear regions, and only exact arithmetic, so every browser makes the same one. A second world needs only data.
- **Done while merging:** a test pins three islands, because saves keep only the world and the seed.
- **Later, if wanted:** two resets look almost the same. 11% of the tiles differ on average, mostly single ones, and never in the start area. See [ideas](ideas.md).
- **Later:** if the data of a new world breaks a rule, the error does not say which one. The first island after the start took up to 51 ms on a busy machine.

## 2.10 One second of the economy: 9/10

Accepted after 2 reviews.

- **Good:** a slow second version, written from the vault alone, agrees within 0.0000000014 in 400 random towns. Nothing falls below zero, and no goods appear or vanish. 10,000 seconds with 50 buildings take 0.05 seconds.
- **Round 1 (7/10):** a full store was reported as "not collected", which would have made players build useless storehouses.
- **Done while merging:** the reviewer's simpler rule. From 90% on, the store counts as full, which the player can see on the bar. The number is in the data files.
- **Good to know:** `got` can exceed `wanted` by a speck of rounding.

## 2.2 Safari's engine on GitHub: 8/10

- **Good:** every push is now played with Safari's engine too, in about a minute. It draws the same colors in the same places as Chromium, and publishing waits for it.
- **Good to know:** the fingers there are artificial, and there are no safe areas. What that cannot prove is written at the top of `scripts/phone.mjs`. Only a real iPhone or the simulator (3.5) can.
- **Later:** nothing notices when the versions on GitHub get old.

## 3.4 Frame and style of the screen: 9/10

Accepted after 2 reviews.

- **Good:** looks like a good board game of timber and parchment, with one clear wine red action. Contrast of at least 5.5 to 1, buttons of at least 48 points. Touches beside the parts reach the map. A new panel takes a few lines.
- **Round 1 (7/10):** a slightly crooked swipe did not close the sheet, and a long price spilled out of its tile.
- **Later:** a thumb that pulls in a wide arc (50 degrees aside) does not close the sheet. The check does not prove that scrolling starts at once.

## 3.2 Camera and gestures: 9/10

Accepted after 2 reviews.

- **Good:** exact math: the touched spot stays below the finger, also on hills and while pinching. 4,000 random runs without a jump or a stuck state. Two-thumb tapping counts every tap. Draws only when something moves.
- **Round 1 (7/10):** the map could be thrown so far that only sea was left, and one slip cost two quick taps. Now at least five tiles always stay in sight, and 6 of 2,000 taps get lost instead of 99.
- **Fixed while merging:** the map hopped when a drag began right after a tap.
- **Accepted:** two fingers that touch and leave without moving are two taps, so an aborted pinch can open a building.
- **Later:** turning the view needs changes in `limits.ts` and in the two-finger drag. `gestures.ts` is the hardest file of the view, keep it from growing.

## 3.3 The island in 3D: 9/10

Accepted after 2 reviews.

- **Good:** no open edge in 12,288 combinations of neighbors. At most 10,610 triangles and 4 draw calls. Claimed land is fresh and inviting, every kind of land can be told apart.
- **Round 1 (7/10):** a dark gap along hill coasts, tiny holes at hill corners, muddy colors of claimed hills.
- **Fixed while merging:** a thin blue line along walls seen edge-on, a crash on land that is not on the island, pale unclaimed hills.
- **Later (step 4):** the sea stands still, and the island still looks like a board. A claimed hill without a visible slope differs from the plain only by its lighter green.

## 3.6 From finger to tile: 8/10

- **Good:** the right tile for 107,999 of 108,000 points against rays through the real mesh, in 6 microseconds each. The marks say by themselves what they mean, and differ without color.
- **Improved after the review:** a tap on a tall building means this building, not the tile behind it. "In range" is a calm light area with dots instead of gray stripes. Island, picking and marks share one description of a tile's shape (`shape.ts`).
- **Later:** trees hide part of the frame around claimable forest tiles, and the real trees of step 4 may hide more.

## 3.7 Buildings in 3D, simple: 9/10

Accepted after 2 reviews.

- **Good:** all seven buildings recognized without labels, at 6 and at 14 tiles across. 200 buildings in 20 draw calls, shadows included, and a new one takes 0.2 milliseconds. Touching fields look like one large field.
- **Round 1 (7/10):** fields on hills did not know their farm and hung over the slope. Short strips of fields looked like dog bones.
- **Later:** the front of the farm is crowded, the two sheep melt into one white lump. Nearly half of the neighboring fields on hills stay apart, because the ground between them is not level.

## 2.12 Time away: 9/10

- **Good:** in about 1,050 normal towns, gold after 8 hours and 14 days is off by at most about a millionth. A year takes half of the real towns under 31 milliseconds. Cutting an absence into pieces changes nothing. It uses the same `tick` as playing, no second set of rules.
- **Changed method, confirmed:** a jump goes as far as the pace allows, and the allowed error grows slowly with the minutes that had to be played. The first plan was up to 49% off in difficult towns.
- **Known limit:** towns with levels above 1,000 that turn around after days of slow drift can be clearly off. Normal towns rarely play that many minutes, and then were still right.
- **Later:** if the worst case takes too long on a phone, let `DOUBLES_AFTER` be 20: it halves the time. Do not simply cap the played minutes, that makes stocks badly wrong.
