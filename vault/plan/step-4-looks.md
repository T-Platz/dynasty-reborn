# Step 4: models and looks

**Goal:** the town looks like a place you want to live in, and still runs smoothly on a phone.

Waves: **1** 4.1, 4.2 · **2** 4.3 to 4.9 · **3** 4.10 to 4.12 · **4** 4.13

All items: read [art and models](../art-and-models.md) first and load the skills `mint-threejs:threejs-game` and `mint-threejs:free-3d-models`. Each building item only replaces its file in `src/view/looks/`, so they do not get in each other's way. New parts are connected with one line in `src/view/view.ts`. Each delivers a picture beside the other buildings, at the size in which they appear on the phone.

## 4.1 Light models

**Needs** step 3 · **Files** `scripts/models/`, `public/models/`, `package.json`, [art and models](../art-and-models.md)

**Do**
- A script fetches the originals listed in `public/models/models.json` into a folder outside Git and turns them into light versions: one mesh, colors stored in the corners, no pictures, at most 1,500 triangles. New packages for this script only: `@gltf-transform/core`, `@gltf-transform/extensions`, `meshoptimizer`.
- Models: medieval-farmstead, low-poly-farm-windmill, medieval-market-stand, low-poly-open-barn (for the storehouse), low-poly-game-oak-tree, low-poly-game-pine-tree.
- `models.json` lists file, name, maker, license, page and source for each.
- A page in `demos/` shows original and light version side by side.

**Not here:** sawmill and blacksmith shop. They come with the chains for wood and tools, after the first version.

**Known from a trial:** about 1,500 triangles look almost like the original. At 800, roofs get holes. The sails of the windmill suffer in any case: take them out and build them from simple shapes, which also lets them turn.

- All models are loaded before the first building is drawn, because the looks in `src/view/looks/` need their shapes at once. So this item also adds the loading, with a small bar on the start page.
- Budget: with the simple shapes, 200 buildings take about 154,000 triangles. The models replace these, they do not come on top.

**Done when**
- All light files together are smaller than 500 kilobytes.
- At phone size, nobody can tell which version is which.

## 4.2 Colors and light

**Needs** step 3 · **Files** `src/view/look.ts`, `src/data/worlds.ts` (colors), `demos/look.html`

Comes before the other items, because they all use these colors.

**Do**
- One palette for the whole game: cream walls, dark timber, wine-red roofs, gray stone, straw, three greens, earth, sand, water. The colors of the land belong to the world, so that another world can look different.
- A low, warm sun, soft shadows, friendly sky color. The grass must not glare as it does now.
- A function that recolors a model to the palette, used for the trees: natural greens instead of turquoise, brown trunks instead of pink.

**Done when**
- The demo shows all colors, one building and both trees under this light, and they look as if made by one hand.

## 4.3 Trees, rocks and bushes

**Needs** 4.1, 4.2 · **Files** `src/view/nature.ts`, demo

**Do**
- Forest tiles get groups of oaks and pines in different sizes, rock tiles groups of rocks from simple shapes.
- A few bushes, flowers and stones on free plains, reeds at the coast. They make room when something is built.
- The same island always looks the same.
- At most 8 draw calls and 60,000 triangles.

**Done when**
- The island looks alive without a single building, and it is still clear at a glance where one can build.

## 4.4 Paths and yards

**Needs** 4.2 · **Files** `src/view/ground.ts`, demo

**Do**
- Ground with a building on it becomes a trodden yard with soft edges.
- Paths appear between neighboring tiles with buildings. Fields get none.
- One mesh for everything, rebuilt only when the town changes.

**Done when**
- A town of 40 buildings looks connected, not like scattered islands.
- Rebuilding takes less than 5 milliseconds.

## 4.5 Farm and fields

**Needs** 4.1, 4.2 · **Files** `src/view/looks/farm.ts`, `src/view/looks/field.ts`, demo

**Do**
- The farm uses the light farmstead. The rest of its tile gets a fence, hay and a vegetable patch.
- Neighboring fields blend into one: rows run on across the edge, fences and field margins only at the outside.
- Wheat grows from green to gold and is cut, in a slow rhythm. A field without a farm lies bare.

**To solve first:** a look knows nothing about time and cannot bring its own material. Growing wheat (here) and smoke (4.7) need a small addition in `src/view/buildings.ts`.

**Done when**
- One, two, three in a triangle, and seven fields each look like one piece.
- All fields together need at most 3 draw calls.

## 4.6 Mill

**Needs** 4.1, 4.2 · **Files** `src/view/looks/mill.ts`, demo

**Do**
- The light windmill with new sails that turn. They turn as fast as the mill is busy and stop when it stands still.
- Sacks and a small cart around it.

**Done when**
- One can see from the sails alone which of three mills is not working.

## 4.7 Bakery and storehouse

**Needs** 4.1, 4.2 · **Files** `src/view/looks/bakery.ts`, `src/view/looks/storehouse.ts`, demo

**Do**
- The bakery is built from simple shapes: half-timbered house, big oven with chimney, loaves on a stand. Smoke rises while it is baking.
- The storehouse uses the light barn with crates, barrels and sacks around it.

**Done when**
- Both fit in beside the library's models, and nobody takes one for the other at phone size.

## 4.8 Houses

**Needs** 4.2 · **Files** `src/view/looks/house.ts`, demo

**Do**
- House tiles from simple shapes in four steps: one hut, two houses, three houses, a dense corner of town with a small court. The step depends on the level and stays at the densest one.
- Three variations per step, chosen by the tile, so that no street looks copied.
- Small things around them: garden, well, laundry, woodpile.
- At most 1,200 triangles per tile.

**Done when**
- Twenty houses side by side look like a grown town, not like a pattern.

## 4.9 Marketplace

**Needs** 4.1, 4.2 · **Files** `src/view/looks/marketplace.ts`, demo

**Do**
- A paved square with three light market stands in different colors, a fountain in the middle, baskets with bread.

**Done when**
- It is the liveliest tile of the town and can be found at once, even zoomed out.

## 4.10 Carts

**Needs** 3.7, 4.2 · **Files** `src/view/carts.ts`, demo · **Read** [resources](../resources-and-chains.md) ("Carts are for the eye")

**Do**
- Small carts travel where goods really flow: field to farm, farm to mill, mill to bakery, producers to storehouse, storehouse to marketplace. The more flows, the more carts.
- What they carry can be seen: sheaves, sacks, loaves.
- At most 30 carts, two draw calls. They change nothing about the economy.

**Done when**
- Watching the carts for 10 seconds explains how the town works.

## 4.11 Small effects

**Needs** 3.15, 4.2 · **Files** `src/view/effects.ts`, demo

**Do**
- Dust when building, a sparkle for a level, something bigger for a milestone, a ring of light for speeding up, a rising "+12" above houses when taxes come in, rarely enough not to annoy.
- At most 3 draw calls. Respects "reduce motion".

**Done when**
- Every action of the player gets a visible answer within a tenth of a second.

## 4.12 Smooth and easy on the battery ⚠

**Needs** 4.3 to 4.9 · **Files** `src/view/quality.ts`, `src/kit/stage.js`, `checks/budget.mjs`

**Do**
- Shadows are redrawn only when the town changes.
- Ask the owner for the numbers that `?stats` shows on their iPhone, before and after.
- Full speed while a finger is on the screen or something important moves, otherwise 30 pictures per second. Nothing is drawn while the page is hidden.
- If a phone cannot keep up, lower the sharpness first, then shadows, then small decorations.
- A check builds a town with 120 buildings on the largest island and measures it.

**Done when**
- Fewer than 150 draw calls and 300,000 triangles in every picture, including those that redraw shadows.
- After 10 minutes of building and moving around, memory is where it was after the first.

## 4.13 One look

**Needs** everything above · **Files** those of step 4, colors and sizes only

**Do**
- Look at a small, a medium and a large town in the morning of the game and after days, close and far, on the iPhone's size. Adjust sizes, colors and spacing until nothing stands out by mistake.
- Update the pictures and facts in [art and models](../art-and-models.md).

**Done when**
- The coordinator and the project owner like it. It is the owner's call.
