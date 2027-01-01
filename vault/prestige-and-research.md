# Prestige and research

Design now, build later. The first version only has to leave room for it.

## Brief

- **Prestige** resets the world for a permanent multiplier.
- **Worlds:** each becomes accessible after a certain amount of prestige. Later worlds have better multipliers for gaining prestige.
- **Seeds:** each reset gets a random seed that slightly changes the generated world. Worlds differ from each other more than two resets of the same world do.
- **Shrines:** each world has a certain set, spread randomly across the map. A shrine boosts a certain production or collection, so each world focuses on another production.
- **Research** exists, details open.

## The risk

Resetting is the best part of an idle game and the worst part of a town builder. If a run lasts an hour, placing a town again and again becomes a chore. If it lasts weeks, prestige hardly happens. New seeds also mean that a saved layout cannot simply be placed again. Hex tiles soften this: a few dozen single taps rebuild a town in minutes.

## Proposals

- **A run takes days, not minutes.** The first prestige comes after 3 to 5 days of short sessions, later ones faster. Land prices rise until growth slows down; the player sees at any time what a reset would bring and decides alone.
- **The story: a new heir.** At a reset, an heir of the dynasty sails to a new island and takes the family's renown along. Renown is the multiplier. Choosing the next world is choosing where to sail.
- **The next run starts faster.** Prestige shortens the early phase, for example with more starting land.
- **Towns are remembered.** On reset the game keeps a picture of the town with its name and numbers in a chronicle.
- **Prestige comes from population, not gold.** The gain depends on how many residents of which tier the town had. So the way to a better reset is a better town.
- **Shrines work in a range.** A shrine must be reached by claiming land and boosts matching buildings within 2 tiles, which is up to 18 tiles. It has to be visible from the start, so that it can be a goal. A new seed then changes the plan for the whole town, not only the scenery.
- **Research belongs to the run.** One project runs at a time, costs gold and takes real time, also while the app is closed. It is reset. What lasts is the prestige multiplier, one simple number.
- **Worlds:** the total of all prestige ever earned unlocks them and is never spent. The multiplier counts in every world. One world is active at a time.
- **Later worlds differ by rule, not only by color:** shape of the island, kinds of terrain, set of shrines.

## What a world consists of (proposal)

World definition in the data files + seed = the map. The same two always give the same island, so a save needs only the seed and the changes of the player, and tests can repeat a map.

## What the first version must prepare

- The save has a version number, a world id, a seed, and separate parts for "this run" and "forever".
- Every rate passes through one place where multipliers are applied.
- The island is generated from a seed from the first day.
