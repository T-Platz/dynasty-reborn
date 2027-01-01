# Decisions

Newest first. Each entry has a date and a reason. A changed decision gets a new entry; the old one stays.

## Open questions

Each has a proposal. Nothing here is decided.

1. **How long is a run, and how is rebuilding kept fun?** Proposal: days, with fewer but upgradable buildings. See [prestige-and-research.md](prestige-and-research.md).
2. **Do shrines work in a range or for the whole island?** Proposal: in a range.
3. **What unlocks a world, and what happens to the old one?** Proposal: the total of all prestige ever earned unlocks it, the multiplier counts everywhere, and only one world is active at a time.
4. **Is research reset with each prestige?** Proposal: yes.
5. **How much should position matter?** Proposal: market range and a few neighbor bonuses, roads only as decoration. See [buildings.md](buildings.md).
6. **Which 3 resources are in the first version?** Proposal: wheat, flour, bread, with gold as currency. See [resources-and-chains.md](resources-and-chains.md).
7. **Square or hex tiles?** Proposal: square. See [buildings.md](buildings.md).
8. **How long is the offline cap?** Proposal: long enough for a night, longer through research.
9. **Language and name of the game?** Proposal: English, with all text in one file so that others can follow.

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
