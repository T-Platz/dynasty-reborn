# Prestige and research

Design now, build later. The first version only has to leave room for it.

## Decided

**Story.** At a reset, an heir of the dynasty sails to a new island and takes the family's renown along. The reset is a new chapter, not a loss.

**What stays and what goes**

| Stays forever | Starts anew |
| --- | --- |
| renown, research and its currency, unlocked worlds | town, land, gold, goods, residents, awakened shrines |

**A run lasts 1 to 3 days** of short sessions. Later runs take about as long, at most slightly longer. They do not get shorter: a stronger dynasty gets further in the same time.

**Renown is the multiplier.** It comes only from residents: how many needs of how many people are met. See [population.md](population.md).

**Worlds.** The total of all renown ever earned unlocks them and is never spent. The multiplier counts in every world. One world is active at a time and is chosen at the reset. Later worlds have better multipliers for gaining renown.

**World and seed.** A world decides the look: shape, heights, colors, plants. The seed only moves the shrines and shifts the land tiles slightly. Switching the world must be a far bigger change than a new seed.

**Shrines boost the whole island.** Each world has its own set, so each world favors different goods. A shrine works once the land below it is claimed. Where it stands still matters, because it has to be reached.

**No plain multipliers on special tiles.** Progress must be limited by tiles, never by special places. In Idle Kingdom Clicker, villages boost their surroundings so strongly that building elsewhere is pointless. Bonuses between neighboring buildings are welcome and may be large, because the player can repeat them anywhere. See [buildings.md](buildings.md).

**Research is permanent.** It unlocks new buildings and perks for all buildings of one type, never for a single building. It costs time and a currency of its own that is not gold. It should feel like alchemy.

**The currency: quintessence.** The word comes from alchemy. One alchemist's tower per island turns goods from the store into quintessence. The player chooses which good goes in; refined goods give more than raw ones. So surplus gets a use, and every chain feeds research. Residents are served first, so the tower never makes anyone hungry.

**One project at a time,** in real time. It goes on while the app is closed and through a reset.

**Research has three kinds of projects.** None of them is required to meet a need, so nobody gets stuck. But they change how a town is played. Flat projects such as "10% more bread" are fine and probably needed, but they are the filling. Unique ones that change a rule or open a new way to build must be the highlights. The examples set the direction, more are needed later.

| Kind | Examples |
| --- | --- |
| Discoveries: new buildings | a watermill for the coast, so mills no longer need hills; an orchard as a second source of food; a monument |
| Recipes: perks for a building type | bakeries need less flour; a field counts double beside water; storehouses reach 3 tiles |
| Comforts: less work in every run | start with more land; new buildings start at a higher level; houses promote themselves |

**Three systems, three jobs**

| System | Gives | Lasts |
| --- | --- | --- |
| Rank of the residents | the buildings a town *needs* for its next needs | one run |
| Research | *other* ways to build, perks per type, comfort | forever |
| Renown | higher numbers for everything that is produced | forever |

## Proposals

**How a run keeps its length.** Costs in a run rise faster than income, so that growth slows after 1 to 3 days. The economy tests include a simulated player who plays many runs in a row and checks the length. This must be tried before much content is built.

**Looks for worlds** that the free models support: a green island with oaks, a rocky highland with pines, a dry southern coast with palms and acacias, a snowy north.

**Towns are remembered.** At the reset the game keeps a picture of the town with its name and numbers.

## What a world consists of

World definition in the data files + seed = the map. The same two always give the same island, so a save needs only the seed and the changes of the player, and tests can repeat a map. Every map must offer enough tiles for each placement rule.

A world is data in [worlds.ts](../src/data/worlds.ts): round places that make the shape of the land and its bays, the groups of hills, beach, rock and forest with their shares, and the start area. [generate.ts](../src/island/generate.ts) draws this pattern, the same for every seed. The seed then moves single tiles of coast, hills, beach, rock and forest, one at a time, and drops each move that would break a rule. The start area and the ring around it never move, so the player recognizes the island at once. `npm run map -- 1 2` prints islands as text.

Because a save holds only world and seed, a later change of the generator or of a world's data changes the islands of saved games.

## What the first version must prepare

- The save has a version number, a world id, a seed, and separate parts for "this run" and "forever".
- Every rate passes through one place where multipliers are applied.
- The island is generated from a world and a seed from the first day.

How a save is written and checked: [save.ts](../src/economy/save.ts).
