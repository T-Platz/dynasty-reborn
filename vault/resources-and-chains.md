# Resources and chains

## Brief

- At most 3 steps per chain.
- Production runs by itself, also while the app is closed. Tapping speeds it up.
- No manual logistics: goods move by themselves.
- First version: 3 resources and one production chain.

## Decided

**First version: wheat > flour > bread,** with gold as currency.

**Gold is not the only thing that counts later.** Gold comes from residents as tax. Other resources such as wood, planks or stone pay for buildings and upgrades. They come after the first version.

**One shared store with limits.** Every good has an island-wide limit. When it is reached, production of that good pauses. The limit grows with the number of buildings that collect or make the good.

**No cap on time away.** Production runs however long the app was closed. Nothing breaks:
- Goods stop by themselves when the store is full.
- Renown depends on residents, and no houses are built while the player is away. Waiting alone brings no large gain.
- Gold keeps coming in, but prices rise so fast that a long absence buys only a few more steps.

## Proposals

**Show the balance, not just the stock.** For each good the player sees "made per minute" against "used per minute", with one clear mark on the bottleneck.

**Tapping.** Tapping a production building speeds it up for a short while and can be held down, so nobody has to tap fast. It should help in a session but never beat building well.

**Calculating time away.** From rates and the moments when a good runs out or fills up, not by replaying every tick. This is fast, exact and works for a year as well as for a minute. A clock that was set back counts as zero time. On return, one short card shows what was made.

## Possible chains for later tiers

Chosen because matching free models exist, see [art-and-models.md](art-and-models.md).

| Chain | Use |
| --- | --- |
| wood > planks | Building material |
| fish | Simple food, one step |
| wool > cloth | Need of a later tier |
| ore > iron > tools | Need of a later tier or building material |

Exact recipes and rates will live in the data files.
