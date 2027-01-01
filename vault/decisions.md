# Decisions

Newest first. Each entry has a date and a reason. A changed decision gets a new entry; the old one stays.

## Open questions

Each has a proposal. Nothing here is decided.

1. **Where does the research currency come from?** Proposal: an alchemist's tower turns goods into quintessence. See [prestige-and-research.md](prestige-and-research.md).
2. **Who unlocks which building?** Proposal: ranks unlock what a town needs, research unlocks what is better.
3. **How does a building improve within a run?** Proposal: about 3 grades with their own look, no endless levels. See [buildings.md](buildings.md).
4. **Are the placement rules of the first version right?** Proposal: the table in [buildings.md](buildings.md).
5. **Is happiness counted per rank, and how is renown calculated?** Proposal: in [population.md](population.md).
6. **What does tapping do exactly?** Proposal: a short boost for the tapped building. See [resources-and-chains.md](resources-and-chains.md).

## 2027-01-01: Runs of 1 to 3 days with equal length

Later runs take as long as early ones, at most slightly longer.
*Reason:* 3 to 5 days was too long for the owner. Equal length keeps the rhythm.

## 2027-01-01: Shrines boost the whole island, no strong local boosts

*Reason:* very strong local boosts, like villages in Idle Kingdom Clicker, make all other tiles pointless and become the real limit. Tiles should be the limit.

## 2027-01-01: Research is permanent and has its own currency

It unlocks buildings and perks per building type, and costs time plus a magical currency.
*Reason:* it should feel like alchemy and like lasting progress, not like another way to spend gold.

## 2027-01-01: No cap on time away

Replaces the cap in the brief.
*Reason:* a cap mainly forces people to come back. Our goods stop at their store limit anyway, and renown depends on residents.

## 2027-01-01: Renown comes only from residents

Number, happiness and rank count. Promoting residents never lowers it.
*Reason:* the best way to a good reset is a good town.

## 2027-01-01: Worlds, story and name

Total renown unlocks worlds and is never spent. An heir sails to a new island at each reset. The name stays Dynasty Reborn, the game is in English.
*Reason:* the story turns the reset into a new chapter.

## 2027-01-01: Terrain, and few placement rules

The island has heights and details. At most one hard placement rule per building. A world changes the look strongly, a seed only slightly.
*Reason:* placement should have some strategy without becoming work.

## 2027-01-01: Goods and resources

The first version has wheat, flour and bread, and gold as currency. Later, other resources are needed as well. Store limits grow with the buildings that collect or make a good. Unmet needs never destroy anything.
*Reason:* start small, but gold alone would be too thin in the long run.

## 2027-01-01: Hex tiles, one building per tile

Every building takes exactly one hex, without exceptions. Land is claimed in the same tiles. Homes get denser as they grow, fields blend together, paths appear by themselves.
*Reason:* small squares make the world large and placing tedious, large squares make the models too big. One tile per building is easy to handle, the space around a building looks natural in a hex, and six equal neighbors make ranges simple.
*Price:* fewer streets and dense rows than in Anno. A look closer to a board game is fine.

## 2027-01-01: Scope of the game

Single player, offline, at most 3 steps per chain and 3 population tiers. No combat, sea trade, manual logistics, governors, villages or trade routes.
*Reason:* it must work in sessions of 2-5 minutes on a small screen.

## 2027-01-01: First version before prestige

One island, 3 resources, one chain, one population tier, claiming land, saving. Prestige and research are designed now and built later.
*Reason:* the basic loop has to be fun first.

## 2027-01-01: Technology

Three.js, Vite, TypeScript for our code; the kit files of the plugin may stay JavaScript. Installable PWA in portrait, menus in HTML/CSS, saves on the device with export and import. GitHub Actions deploys to GitHub Pages, with relative file paths.
*Reason:* runs in the browser, works offline, needs no server.

## 2027-01-01: Data apart from 3D code

Buildings, recipes and balance numbers live in data files, with tests for the economy.
*Reason:* balance can change and be tested without touching the 3D code.

## 2027-01-01: Way of working

A short plan gets an OK before building starts. Before every commit, the tests run and the game is checked in a browser at phone size with screenshots. The vault changes in the same commit as the thing it describes. A short CLAUDE.md states these rules and points to [index.md](index.md).
*Reason:* keeps design, code and explanation together.
