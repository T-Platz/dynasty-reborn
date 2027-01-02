# Resources and chains

## Brief

- At most 3 steps per chain.
- Production runs by itself, also while the app is closed. Tapping speeds it up.
- No manual logistics: goods move by themselves.
- First version: 3 resources and one production chain.

## Decided

**First version: wheat > flour > bread,** with gold as currency.

**Gold is not the only thing that counts later.** Gold comes from residents as tax. Other resources such as wood, planks or stone pay for buildings and upgrades. They come after the first version.

**One shared store with limits.** Every good has an island-wide limit. When it is reached, production of that good pauses.

**Only collection buildings fill the store.** A bakery only bakes. A storehouse collects the bread of the buildings around it. Every storehouse raises the limits.

**How goods travel**

| From | To | Needs a connection | Limit |
| --- | --- | --- | --- |
| producer | producer that uses the good | yes, within 2 tiles | none: the receiver fetches what it needs to be fully busy |
| producer | storehouse | yes, in range | collecting power of the storehouse |
| storehouse | producer that uses the good | yes, in range | none |
| storehouse | marketplace | no | none |
| marketplace | residents | yes, house in range | none |

**Two bottlenecks in balance.** Sometimes too little is made, sometimes too little is collected. Neither may always be the answer, so the balance numbers have to keep both close together. Moving goods inside a chain is never the problem.

**A chain can be spread over the island.** A farm at one end and a mill at the other work together if each has a storehouse in range.

Storehouses can be built in any number, and each costs a tile. So tiles stay the real limit.

**Neighbors first.** A mill uses wheat from farms close by before it takes any from the store. Taking out of the store does not use collecting power.

**Nothing is thrown away.** Every producer has a small yard for its finished goods. Neighbors fetch from it, then storehouses collect the rest. When the yard is full, the building stops and shows a sign.

**Tapping** a production building (farm, mill, bakery) speeds it up for a short while. Storehouses cannot be sped up. Holding the finger down does the same as tapping fast.

**No cap on time away.** Production runs however long the app was closed. Nothing breaks:
- Goods stop by themselves when the store is full.
- Renown depends on residents, and no houses are built while the player is away. Waiting alone brings no large gain.
- Gold keeps coming in, but prices rise so fast that a long absence buys only a few more levels. The simulated player of the economy tests must confirm this.

**Show the balance, not just the stock.** For each good the player sees "made per minute" against "used per minute", with one clear mark on the bottleneck.

**Details of travel,** to be tuned while playing:
- Touching tiles are 1 tile apart. Producers reach each other over 2 tiles. A storehouse should reach a little further than that, 3 tiles at first. All ranges are numbers in the data files.
- Goods in range of several storehouses go to the one with room to spare.

**Carts are for the eye.** They show the traffic between buildings but cause no delay. That keeps the economy exact and easy to calculate for time away: goods are in a yard or in the store, never on the road.

**Calculating time away.** The game plays a few minutes second by second and, as soon as nothing changes its pace any more, jumps to the next moment when a good runs out or fills up. This was tried out: it is fast, works for a year as well as for a minute, and gives the same result as staying. Details in [architecture.md](architecture.md). A clock that was set back counts as zero time. On return, one short card shows what was made.

## Possible chains for later tiers

Chosen because matching free models exist, see [art-and-models.md](art-and-models.md).

| Chain | Use |
| --- | --- |
| wood > planks | Building material |
| fish | Simple food, one step |
| wool > cloth | Need of a later tier |
| ore > iron > tools | Need of a later tier or building material |

Exact numbers live in the data files: recipes and rates in [buildings.ts](../src/data/buildings.ts), ranges, yard size and tapping in [rules.ts](../src/data/rules.ts), the goods in [goods.ts](../src/data/goods.ts).
