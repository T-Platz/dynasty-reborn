# Plan for the first version

The work is cut into small items. Each one is built by a fresh subagent, reviewed by another one and accepted with a score of at least 8 out of 10. The [reviews](reviews.md) are kept. [How we work](plan/how-we-work.md) has the rules, [architecture](architecture.md) the contract between the items.

| Step | Items | What there is at the end |
| --- | --- | --- |
| [2: the economy without 3D](plan/step-2-economy.md) | 15 | A chart of how a simulated player's town grows over 3 days |
| [3: the island you can play on](plan/step-3-island.md) | 17 | The first version to play on the phone, with simple shapes |
| [4: models and looks](plan/step-4-looks.md) | 13 | The same game, but beautiful |
| [5: a finished first version](plan/step-5-polish.md) | 9 | Installable, offline, with first steps and sound |

Before each step, the project owner gives an OK. After each step, they see the result and decide whether it goes to `main`.

## Small choices, decided on 2027-01-02

1. **The first house is free.** Together with the base tax, nobody can ever get stuck without gold.
2. **A new house is full at once.** Residents do not move in one by one.
3. **Only plains and hills without trees or rocks can be claimed and built on.** Forest, rocks and beach are scenery until later buildings need them.
4. **Only production can be sped up by tapping:** farm, mill and bakery. Storehouses cannot.
5. **Removing a building gives back half of its price.** The share is one number in the data files, not a setting in the game. Moving stays free.
6. **The view moves and zooms but does not turn yet.** Turning comes later, see below.
7. **Goals for the pace** are listed in item 2.15, for example first bread within 3 minutes of playing.

The OK for steps 2 and 3 also covered the proposals of the design pages that they use. Step 4 still uses proposals from [art and models](art-and-models.md) and waits for its own OK.

## Items and status

Status: open, in work, done. Items marked with ⚠ are very complex: Opus builds and reviews them instead of Sonnet.

### Step 2

| Item | Needs | Status |
| --- | --- | --- |
| 2.1 Test bench for the iPhone 18 Pro | | done |
| 2.2 Safari's engine on GitHub | 2.1 | done |
| 2.3 Shared types and data files | | done |
| 2.4 Levels and prices | 2.3 | done |
| 2.5 Who is connected with whom | 2.3 | done |
| 2.6 Where may I build and claim? | 2.3 | done |
| 2.7 Fair sharing | 2.3 | done |
| 2.8 Save format | 2.3 | done |
| 2.9 Island from a world and a seed | 2.1, 2.3 | done |
| 2.10 One second of the economy ⚠ | 2.4, 2.5, 2.7 | done |
| 2.11 Everything the player can do | 2.4, 2.6 | done |
| 2.12 Time away ⚠ | 2.10 | in work |
| 2.13 Overview for the screen | 2.10 | in work |
| 2.14 Simulated player | 2.9, 2.11, 2.12, 2.13 | open |
| 2.15 First balance | 2.14 | open |

### Step 3

| Item | Needs | Status |
| --- | --- | --- |
| 3.1 The running game | step 2 | open |
| 3.2 Camera and gestures ⚠ | 2.1 | in work |
| 3.3 The island in 3D | 2.1, 2.9 | in work |
| 3.4 Frame and style of the screen | 2.1, 2.3 | in work |
| 3.5 Trial: a simulated iPhone 18 Pro on GitHub | 2.2 | in work |
| 3.6 From finger to tile | 3.2, 3.3 | open |
| 3.7 Buildings in 3D, simple | 3.3 | open |
| 3.8 Building panel | 3.1, 3.4 | open |
| 3.9 Town panel | 3.1, 3.4 | open |
| 3.10 Welcome back | 3.1, 3.4 | open |
| 3.11 The parts come together | 3.1, 3.2, 3.4, 3.6, 3.7, 3.8, 3.9, 3.10 | open |
| 3.12 Upgrade menu | 3.11 | open |
| 3.13 Building and moving | 3.11 | open |
| 3.14 Claiming land | 3.11 | open |
| 3.15 Speeding up by touch | 3.11 | open |
| 3.16 Signs above buildings | 3.11 | open |
| 3.17 The first session | all of step 3 | open |

### Step 4

| Item | Needs | Status |
| --- | --- | --- |
| 4.1 Light models | step 3 | open |
| 4.2 Colors and light | step 3 | open |
| 4.3 Trees, rocks and bushes | 4.1, 4.2 | open |
| 4.4 Paths and yards | 4.2 | open |
| 4.5 Farm and fields | 4.1, 4.2 | open |
| 4.6 Mill | 4.1, 4.2 | open |
| 4.7 Bakery and storehouse | 4.1, 4.2 | open |
| 4.8 Houses | 4.2 | open |
| 4.9 Marketplace | 4.1, 4.2 | open |
| 4.10 Carts | 3.7, 4.2 | open |
| 4.11 Small effects | 3.15, 4.2 | open |
| 4.12 Smooth and easy on the battery ⚠ | 4.3 to 4.9 | open |
| 4.13 One look | all of step 4 | open |

### Step 5

| Item | Needs | Status |
| --- | --- | --- |
| 5.1 Menu | step 4 | open |
| 5.2 Sounds | step 4 | open |
| 5.3 Installable and offline | step 4 | open |
| 5.4 Easy to read and use | step 4 | open |
| 5.5 First steps | 5.1, 5.4 | open |
| 5.6 At home on the iPhone | 5.1, 5.3 | open |
| 5.7 Endurance test | 5.5, 5.6 | open |
| 5.8 Second balance | 5.5 | open |
| 5.9 Ready | all of step 5 | open |

## Not in this plan

- **Turning the view.** Wanted by the owner, as an item after the first version. Camera (3.2) and picking (3.6) should not make it harder than necessary.
- Prestige, renown, research, shrines, more worlds, more ranks and goods. The plan only leaves room for them: a place for lasting progress in the save, one place for multipliers, islands from world and seed. They get their own plan once the first version has been played, because playing will change what we want.
- Streams on the island. They run along the edges of tiles and cost much work for little effect.
- Everything in [ideas](ideas.md).
