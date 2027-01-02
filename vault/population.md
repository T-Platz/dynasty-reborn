# Population

## Decided

- At most 3 ranks for now, one in the first version. "Rank" and "population tier" mean the same.
- The needs of each rank grow. Meeting them unlocks the next rank, new buildings and new goods.
- **Residents pay gold as tax.** They are not needed as workers.
- **Unmet needs slow growth but never destroy anything.** Nobody falls back to a lower rank.
- **Happiness is shown per rank,** not per house.
- **Some needs work in an area.** A chapel serves the houses around it, not the whole island. For the rank, the share of its residents that are in range counts. The panel shows one line, for example "Chapel 80%", and tapping it marks the houses without a chapel on the map.
- **Residents get all goods at a marketplace.** It hands out everything from the store, without a limit, to the houses in range. A house without one can be built, but its residents consume nothing and their needs for goods are not met.
- **If there is too little,** all houses with a marketplace get the same share.
- **Everybody pays a tiny base tax,** even without bread, so that a player without gold is never stuck.

**Renown comes from met needs.** Every need gives renown, depending on how many residents have it and how well it is met:

> renown = sum over all needs of (residents with this need × share that is met × value of the need)

Rank itself is not part of it. A promotion only adds needs and keeps the old ones, so it cannot lower renown. This holds even when the promoted house gets more residents: they share the same bread, and the amount of bread that is eaten stays the same. Two conditions: a promoted house never holds fewer residents, and an old need never loses value in a higher rank.

The screen may stay simple, for example one number for the renown a reset would bring now.

**When a need is met**

| Kind of need | Met when | Example |
| --- | --- | --- |
| Goods | the house has a marketplace in range and the store has enough | bread, cloth |
| Area | the house is in range of the building | chapel |

Public buildings serve everyone in range, without a limit. Their price is the tile they stand on.

**Each need has two values in the data files:** the tax and the renown it gives. So happier residents pay more. Base tax, bread need and bread tax are in [rules.ts](../src/data/rules.ts), residents per house in [buildings.ts](../src/data/buildings.ts). The renown value comes with prestige.

## Proposals

**Promotion is one tap.** A house can be promoted when its needs are met. It costs gold and, later, building materials. A second button promotes all that can be paid for. The house keeps its level.

| Rank (working name) | Needs |
| --- | --- |
| Settlers | bread |
| Artisans | Settlers' needs, cloth, chapel |
| Notables | all of the above, tools or a luxury good, one more public building |
