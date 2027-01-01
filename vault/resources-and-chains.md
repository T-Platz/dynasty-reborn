# Resources and chains

## Brief

- At most 3 steps per chain.
- Production runs by itself, also while the app is closed, up to a cap. Tapping speeds it up.
- No manual logistics: goods move by themselves.
- First version: 3 resources and one production chain.

## Proposals

**First version: wheat > flour > bread.** These are the 3 resources. Gold is the currency and does not count as one. Residents eat bread and pay gold; gold buys buildings and land. Building materials such as planks come with the next chain.

**One shared store.** Every good goes into one island-wide stock. Each good has a storage limit; when it is full, production of that good pauses. That keeps chains meaningful, because surplus has no use.

**Show the balance, not just the stock.** For each good the player sees "made per minute" against "used per minute", with one clear mark on the bottleneck.

**Nothing collapses.** When a need is not met, income and growth slow down. Nobody dies and no building is lost. A player who was away for a week comes back to a pause, never to a ruin.

**Tapping.** Tapping a production building speeds it up for a short while and can be held down, so nobody has to tap fast. It should help in a session but never beat building well.

**Offline.** Elapsed time is calculated from rates and the moments when a good runs out or fills up, not by replaying every tick. This is fast, exact and easy to test. A clock that was set back counts as zero time.

## Possible chains for later tiers

Chosen because matching free models exist, see [art-and-models.md](art-and-models.md).

| Chain | Use |
| --- | --- |
| wood > planks | Building material |
| fish | Simple food, one step |
| wool > cloth | Need of a later tier |
| ore > iron > tools | Need of a later tier or building material |

Exact recipes and rates will live in the data files.
