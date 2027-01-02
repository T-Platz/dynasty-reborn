# Buildings

## Brief

- Build freely on one island. Tap to place buildings on a grid.
- Drag to pan, pinch to zoom, portrait, one-handed.
- Claim land to get more space.
- Replace basic buildings with better ones.

## Decided

**Hex tiles, one building per tile, no exceptions.** Picking a tile is the whole act of placing: no footprints, no turning, no fitting. Important buildings stand out through height and detail, not through a larger base. Reasons in [decisions.md](decisions.md).

**Land uses the same tiles.** The player claims, builds and upgrades on the same hexes.

**Claiming and moving.** Only a plain or hill without trees or rocks that touches the claimed land can be claimed. A moved building follows the same placement rules as a new one, and its own tile counts as free. It keeps its level, the goods in its yard and a running speed-up. Fields stay when their farm moves away; they just have no farm.

**The space around a building is part of the design.** A building does not fill its hex. The rest becomes garden, fence, trees or a pile of wood.

**Homes get denser.** A house tile shows a small cluster of houses that fills up as its population grows.

**Neighbors of the same type can blend together.** Fields surely do, into one large field. For other buildings we try it and keep only what looks good.

**Paths appear by themselves** between neighboring tiles. The player never builds roads.

**The island is not flat.** It has terrain and details.

**At most one hard placement rule per building.** Placement gets a little strategy, but not much. The rule is written on the building's panel, and fitting tiles light up while placing.

**Many levels.** Every building that produces can be upgraded far, with rising prices. A tap on the upgrade button buys one level. A long press opens a small menu with "max" and about three sensible goals, for example from level 35 to 40, 50 or 100. A switch "all of this type" applies the choice to every bakery at once. Several at once always grow from the lowest level up: "max" spends what the gold allows that way, and a fixed goal is bought for all of them or for none.

**Milestones.** At certain levels a building makes a big jump, about double. They go on without end and are not tied to new models, because models run out and levels do not.

**Who has levels?** Farm, mill and bakery (more output), house (more residents), storehouse (more collecting power and higher limits). Fields grow with their farm. Public buildings have none: their price is the tile.

**Placement rules of the first version**

| Building | Rule |
| --- | --- |
| Farm | on a plain |
| Wheat field | touches a farm |
| Mill | on a hill, for the wind |
| Bakery, house, storehouse, marketplace | none |

Ranges are no placement rules. A house without a marketplace nearby can be built, it just gets no goods. A bakery without a storehouse gets a warning sign.

**Good neighbors may help a lot.** A farm yields more with each wheat field that touches it, up to six. A field counts for every farm it touches. Such bonuses come from what the player builds, so they can be repeated anywhere. What we avoid is a plain multiplier on a few special tiles.

A farm has only six sides, so every other building that touches it takes the place of a field. Mills work from 2 tiles away and can stay outside. That is the kind of small decision we want.

**Large tiles.** About 5 to 6 hexes fit across a phone screen, so each is easy to hit with a thumb. The island is only a few screens large.

**Fewer, better buildings.** Aim for a few dozen buildings per town. Growth comes from upgrading in place.

**Three heights.** Coast, plain and hill, in low steps that never hide the tile behind. Rocks, trees, bushes and streams add detail. What can be built on must be clear at a glance.

**Upgrade menu.** It suggests the next milestones and round numbers. A small arrow on the button hints at the long press.

**One action per gesture.**
- Tap a building: a small panel opens at the bottom with its state and the upgrade button. Farm, mill and bakery also get a boost.
- Build: pick in the bottom bar, possible tiles light up, tap one, confirm near the thumb. Fields and houses stay selected for placing several.
- Moving a building is free, so a mistake costs nothing.
- Removing gives back half of what the newest building of its kind cost, and half of what its levels cost. So removing and building again never pays. Goods in its yard are gone.
- Pinching needs two hands. Double-tap-and-drag zooms with one thumb as well.

## Numbers

Prices, levels and placement rules of each building are in [buildings.ts](../src/data/buildings.ts). Land price, starting gold, milestones and the share that comes back on removal are in [rules.ts](../src/data/rules.ts).

## Proposals

**Looks.** One model per building is enough. Only house clusters get denser, in a few steps, and stay at the densest one.
