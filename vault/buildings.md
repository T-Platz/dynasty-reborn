# Buildings

## Brief

- Build freely on one island. Tap to place buildings on a grid.
- Drag to pan, pinch to zoom, portrait, one-handed.
- Claim land to get more space.
- Replace basic buildings with better ones.

## Decided

**Hex tiles, one building per tile, no exceptions.** Picking a tile is the whole act of placing: no footprints, no turning, no fitting. Important buildings stand out through height and detail, not through a larger base. Reasons in [decisions.md](decisions.md).

**Land uses the same tiles.** The player claims, builds and upgrades on the same hexes.

**The space around a building is part of the design.** A building does not fill its hex. The rest becomes garden, fence, trees or a pile of wood.

**Homes get denser.** A house tile shows a small cluster of houses that fills up as its population grows.

**Neighbors of the same type can blend together.** Fields surely do, into one large field. For other buildings we try it and keep only what looks good.

**Paths appear by themselves** between neighboring tiles. The player never builds roads.

**The island is not flat.** It has terrain and details.

**At most one hard placement rule per building.** Placement gets a little strategy, but not much. The rule is written on the building's panel, and fitting tiles light up while placing.

## Proposals

**Large tiles.** About 5 to 6 hexes fit across a phone screen, so each is easy to hit with a thumb. The island is only a few screens large.

**Fewer, better buildings.** Aim for a few dozen buildings per town. Growth comes from upgrading in place.

**Three heights.** Coast, plain and hill, in low steps that never hide the tile behind. Rocks, trees, bushes and streams add detail. What can be built on must be clear at a glance.

**Grades instead of endless levels.** Each building has about 3 grades, each with a visibly better model. The player replaces the basic one in place, one by one or all of a type at once. Endless levels would mean hundreds of taps per run. Growth beyond that comes from research, shrines and renown.

**Placement rules of the first version**

| Building | Rule |
| --- | --- |
| Marketplace | none |
| House | within range of a marketplace |
| Farm | on a plain |
| Wheat field | touches a farm |
| Mill | on a hill, for the wind |
| Bakery | none |

The only bonus from position: a farm yields more with each wheat field that touches it, up to six. A field counts for every farm it touches, so nothing has to be assigned.

**One action per gesture.**
- Tap a building: it gets a boost and a small panel opens at the bottom with its state and the upgrade button.
- Build: pick in the bottom bar, possible tiles light up, tap one, confirm near the thumb. Fields and houses stay selected for placing several.
- Moving a building is free, so a mistake costs nothing.
- Pinching needs two hands. Double-tap-and-drag zooms with one thumb as well.
