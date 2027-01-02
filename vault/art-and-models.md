# Art and models

## Brief

- Low-poly only, by Quaternius and Kenney. Missing things (houses, wheat fields, bakery, roads) are built from simple shapes in matching colors.
- Models are saved in `public/models` with a `models.json` that lists maker, license and source.
- Repeated objects are instanced, heavy models get lighter versions.
- Budget: fewer than 150 draw calls and 300,000 triangles.
- Source: the Mint plugin and its connector. If mint.gg is blocked, [github.com/mintdotgg/free-low-poly-models](https://github.com/mintdotgg/free-low-poly-models).

## Measured on 2027-01-01

Original files from the GitHub repository. Each material is one draw call.

| Model | Maker | Triangles | Materials |
| --- | --- | --- | --- |
| medieval-sawmill | Quaternius | 4,335 | 10 |
| medieval-farmstead | Quaternius | 4,162 | 7 |
| low-poly-farm-windmill | Quaternius | 7,827 | 7 |
| medieval-blacksmith-shop | Quaternius | 7,659 | 8 |
| medieval-market-stand | Quaternius | 1,548 | 4 |
| low-poly-game-oak-tree | Kenney | 196 | 2 |
| low-poly-game-pine-tree | Kenney | 230 | 2 |

What follows from this:

- **The originals are too heavy for a town.** About 50 buildings would use up all triangles, and half as many if shadows are drawn in every frame. Proposal: each model gets a light version with its materials merged into one. Tried on 2027-01-02: at about 1,500 triangles they look almost like the originals, at 800 the roofs get holes. The sails of the windmill have to be rebuilt.
- **Draw calls are solved by merging materials.** One building type is then one draw call, however often it stands there.
- **Colors do not match yet.** The buildings share cream walls, dark timber and wine-red roofs. The two trees are turquoise with salmon trunks and must be recolored.
- **Proposal: shadows are redrawn only when the town changes,** and the picture only when something moves. This saves battery.

## The tile as a stage

Every building stands on one hex, see [buildings.md](buildings.md). The size of a tile and its heights are in [sizes.ts](../src/view/sizes.ts): about 1 unit for 4 m, so a house is about 2 units high. The models have roughly square bases and leave about 40% of the tile free, so each building type needs a small surrounding of simple shapes. House tiles need several steps of density. The look may lean toward a board game.

## Buildings of the first version

Until the looks of step 4 they are put together from simple solids, one file per type in [looks](../src/view/looks). Each is told apart by one thing that can be seen from far away:

| Building | Sign |
| --- | --- |
| Farm | thatched barn, haystacks, sheep |
| Wheat field | golden wheat inside a fence |
| Mill | four large sails |
| Bakery | a giant loaf on the roof, a domed oven with a tall chimney |
| Storehouse | large slate roof, barrels and crates |
| House | wine-red roofs, one to four houses |
| Marketplace | striped awnings on a paved square |

- **One shape, one draw call:** [instances.ts](../src/view/instances.ts) draws all copies of a shape together. Low shapes, such as those of the fields, cast no shadow. A town with every type takes 20 draw calls, shadows included, however large it is.
- **Fields** are made of six pieces around the corners of the tile. Fields that touch on level ground grow together, elsewhere a fence stands inside the tile. On hills two fields stay apart where lower land beside their shared edge would leave the wheat hanging in the air.
- **Houses** get denser at each milestone of their level, up to the fourth step.

## Icons

26 icons for goods, buildings, signs and buttons, made in the three art rounds on 2027-01-02. One SVG file each in [src/ui/icons](../src/ui/icons).

- **Style:** painted wood in large facets, light from the top left, one dark timber outline, a thin cream rim. The rim makes them work on cream, on dark timber and on grass.
- **Signs carry one badge:** red X means something is missing, a golden clock means goods are waiting, a green check means full and fine.
- New icons follow the same rules: 48 units wide, outline 2.5 units, colors from the same palette.

## Menus

The menus look like the buildings: cream plaster in a frame of dark timber, wine red for the one thing to do. Buttons are thick tiles that go down when pressed, not pills. Colors and sizes are in [style.css](../src/ui/style.css), which takes the colors from the icons.

- **Type:** titles, buttons and numbers in [Grenze](https://github.com/Omnibus-Type/Grenze), 600 only, by Omnibus-Type under the [SIL Open Font License](../src/ui/fonts/LICENSE-grenze.txt). It has a medieval touch, stays readable and its digits can have equal width. The file is the Latin subset of about 16 kilobytes. Sentences are in Charter, which every iPhone has.
- **Why a font file:** the titles carry most of the character, and no font of the iPhone does this.
- **While it loads** a serif of the iPhone stands in (`font-display: swap`), so that no label is ever blank. The file comes with the game, so this lasts a moment at most; a preload could shorten it.
- **Parts:** how a panel is made from them is shown at the top of [sheet.ts](../src/ui/sheet.ts), and all of them in `demos/frame.html`.

## Also in the library

medieval-harbor-port, medieval-gold-mine, medieval-fantasy-inn, medieval-horse-stable, medieval-bell-tower, low-poly-open-barn, low-poly-woolly-sheep, wooden-waterwheel, stone-altar, stone-pedestal-column (the last two could become shrines). There is no ordinary house, road, rock or bakery.

## Kit of the plugin

- Useful: stage and light, model loading and instancing, shapes, sounds.
- Not useful: its input (a joystick), the walking figure and the car. Pan, pinch and tap need our own code.
- Its instancing expects a fixed number of copies. A growing town needs a version that can add and remove them.
