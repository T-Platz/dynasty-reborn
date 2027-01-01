# Decisions

Newest first. Each entry has a date and a reason. A changed decision gets a new entry; the old one stays.

## Open questions

Each has a proposal. Nothing here is decided.

1. **How long is a run?** Proposal: 3 to 5 days for the first, shorter ones later. See [prestige-and-research.md](prestige-and-research.md).
2. **Do shrines work in a range or for the whole island?** Proposal: in a range of 2 tiles.
3. **How do worlds work?** Proposal: the total of all prestige ever earned unlocks them, the multiplier counts everywhere, one world is active at a time and is chosen at the reset.
4. **Is research reset with each prestige?** Proposal: yes. One project at a time, costs gold and real time.
5. **Do terrain and placement rules matter?** Proposal: yes, with at most one rule per building. See [buildings.md](buildings.md).
6. **Which 3 resources are in the first version?** Proposal: wheat, flour, bread, with gold as currency. See [resources-and-chains.md](resources-and-chains.md).
7. **How long is the offline cap?** Proposal: one night, fixed at first. Longer as a lasting reward for reaching new worlds, not through research, because research is reset.
8. **What is the story of a reset, and the name of the game?** Proposal: an heir of the dynasty sails to a new island, and the game keeps the name Dynasty Reborn. Text in English, in one file.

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
