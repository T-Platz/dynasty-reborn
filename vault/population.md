# Population

## Decided

- At most 3 ranks for now, one in the first version. "Rank" and "population tier" mean the same.
- The needs of each rank grow. Meeting them unlocks the next rank, new buildings and new goods.
- **Residents pay gold as tax.** They are not needed as workers.
- **Unmet needs slow growth but never destroy anything.** Nobody falls back to a lower rank.
- **Happiness is shown per rank,** not per house.
- **Some needs work in an area.** A chapel serves the houses around it, not the whole island.

**Renown comes from met needs.** Every need gives renown, depending on how many residents have it and how well it is met:

> renown = sum over all needs of (residents with this need × share that is met × value of the need)

Rank itself is not part of it. A promotion only adds needs and keeps the old ones, so it cannot lower renown. This holds even when the promoted house gets more residents: they share the same bread, and the amount of bread that is eaten stays the same. Two conditions: a promoted house never holds fewer residents, and an old need never loses value in a higher rank.

The screen may stay simple, for example one number for the renown a reset would bring now.

## Proposals

**How area needs fit happiness per rank.** Every house is either in range of a chapel or not. For the rank, the need is met by the share of its residents that are in range. The panel shows one line, for example "Chapel 80%". Tapping the line marks the houses without a chapel on the map. So there is one number per rank, and the map shows where to act.

| Kind of need | Met when | Example |
| --- | --- | --- |
| Goods | the store has enough for everyone | bread, cloth |
| Area | the house is in range of the building | marketplace, chapel |

Public buildings serve everyone in range, without a limit. Their price is the tile they stand on.

**Each need has two values in the data files:** the tax and the renown it gives. So happier residents pay more.

**Promotion is one tap.** A house can be promoted when its needs are met. It costs gold and, later, building materials. A second button promotes all that can be paid for. The house keeps its level.

| Rank (working name) | Needs |
| --- | --- |
| Settlers | bread, marketplace |
| Artisans | Settlers' needs, cloth, chapel |
| Notables | all of the above, tools or a luxury good, one more public building |
