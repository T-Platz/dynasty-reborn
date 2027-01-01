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

## Proposals

**Large tiles.** About 5 to 6 hexes fit across a phone screen, so each is easy to hit with a thumb. The island is only a few screens large.

**Fewer, better buildings.** Aim for a few dozen buildings per town. Growth comes from upgrading in place.

**Terrain decides what goes where.** Plains, forest, rock, coast and water. Most buildings stand on plains; later ones need their terrain, for example a woodcutter beside forest. This makes seeds and worlds matter. In the first version only plains can be built on, the rest shapes the island.

**One placement rule per building, at most.** It is written on the building's panel and shown on the map while placing.
- A house must be within range of a marketplace.
- A farm yields more for every wheat field that touches it, up to six. A field counts for every farm it touches, so nothing has to be assigned and compact patterns pay off.
- Mill and bakery can stand anywhere.

**One action per gesture.**
- Tap a building: it gets a boost and a small panel opens at the bottom with its state and the upgrade button.
- Build: pick in the bottom bar, possible tiles light up, tap one, confirm near the thumb. Fields and houses stay selected for placing several.
- Moving a building is free, so a mistake costs nothing.
- Pinching needs two hands. Double-tap-and-drag zooms with one thumb as well.
