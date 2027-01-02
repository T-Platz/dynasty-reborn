# Decisions

Newest first. Each entry has a date and a reason. A changed decision gets a new entry; the old one stays.

## Open questions

None that block steps 2 and 3. Left for later, when there is something to play:

- Exact numbers, such as ranges, prices and milestone levels.
- Names and needs of the second and third rank.
- The list of research projects, shrines and worlds.

## 2027-01-02: The simulated iPhone is a 17 Pro with iOS 26

A job on GitHub opens the built game in Apple's simulated iPhone with the real Safari, takes pictures, collects errors and does one tap, one drag, a double tap and a long press. It runs when its files change and by hand as a last look before publishing; publishing does not wait for it. What it judges: top of [iphone.mjs](../scripts/iphone.mjs).

Tried on GitHub's free Mac (3 cores, 7 GB):
- iPhone 18 Pro with iOS 27.0: the whole machine froze and the log was lost.
- iPhone 18 Pro with iOS 27.2: started in about 3 minutes, then the machine stayed overloaded and the page had not reported back when the time ran out.
- iPhone 17 Pro with iOS 26.5: the game opened and took a tap and a drag. The run was still red, because the remote control stopped answering during a drag on a test page that scrolled.

A green run of the job, without those test pages, takes about 6 minutes.

*Reason:* a check that runs is worth more than the newest model, and a bigger Mac costs money. Try the iPhone 18 Pro again when there is an iOS 27 newer than 27.2 or a bigger free Mac, and in any case when GitHub drops iOS 26 (the job then says so). The iPhone 18 Pro itself is still covered by our own bench and by [the real phone](plan/on-the-iphone.md).

## 2027-01-02: Seven small choices, and the start of steps 2 and 3

See "Small choices" in the [plan](plan.md). The owner changed three of them: tapping speeds up production only, removing a building gives back 50% (a number in the data files), and turning the view is wanted later.

## 2027-01-02: Reviews with a score, art in three rounds

One agent builds an item, another one reviews it, and only a score of 8 out of 10 or more is accepted. The final feedback is kept in [reviews.md](reviews.md). New art starts with 20 sketches, becomes 5 proposals and then one result. Details in [how we work](plan/how-we-work.md).
*Reason:* the owner's wish. Kept feedback shows later what is worth polishing.

## 2027-01-02: Subagents build, a coordinator checks

The first version is cut into small items with a fixed contract between them. A fresh subagent builds each one, the coordinator checks and merges. See [plan.md](plan.md).
*Reason:* the owner's wish. Small items can be built side by side and checked one by one.

## 2027-01-02: Tests aim at the iPhone 18 Pro

Every check runs at its screen size, as installed app and as Safari tab. Work is tested with the local build; the published page is only checked after a merge. Safari's engine is missing locally, so GitHub will test with it (items 2.2 and 3.5 of the plan).
*Reason:* the owner's wish. From a change to a picture takes about 4 seconds locally. The published page needs a merge to `main` and about half a minute, and shows the same build.

## 2027-01-02: Four rules of the economy

With too little bread, all houses with a marketplace get the same share. Everybody pays a tiny base tax. Goods from neighbors are used before those from the store. A producer whose goods nobody takes stops, and nothing is thrown away.
*Reason:* fair, easy to explain, and nobody can get stuck.

## 2027-01-01: Production and collecting are balanced bottlenecks

Producers pass goods to each other over 2 tiles without a limit, and fetch from the store through any storehouse in range. Collecting into the store is limited, but must not be the only bottleneck.
*Reason:* the player should have two different things to improve. A chain may be spread over the whole island.

## 2027-01-01: Goods reach residents through marketplaces

Houses need a marketplace in range to consume anything. Storehouses and marketplaces need no connection. *Reason:* it is clear where residents get their bread.

## 2027-01-01: Endless milestones without new models

Certain levels about double a building's effect. Looks are not tied to them.
*Reason:* levels have no end, but models do.

## 2027-01-01: Three kinds of research

Discoveries, recipes and comforts. None is required to meet a need.
*Reason:* ranks unlock what a town needs, research changes how it is played.

## 2027-01-01: Area needs count by share

A rank shows which share of its residents is in range of a public building.
*Reason:* keeps chapels and the like without happiness per house.

## 2027-01-01: Renown is calculated from met needs

Not from rank. Replaces the earlier proposal with a base value per rank.
*Reason:* promotion only adds needs, so it can never lower renown. Simpler to explain as well.

## 2027-01-01: Only collection buildings fill the store

Production buildings may pass goods to each other directly, but only a storehouse brings goods into the shared store.
*Reason:* gives layout a purpose and keeps a part of Anno without manual logistics.

## 2027-01-01: Many levels per building

One tap buys a level, a long press offers max and a few sensible goals.
*Reason:* growing levels are the core of an idle game, and the menu avoids hundreds of taps.

## 2027-01-01: Neighbor bonuses may be large

Only plain multipliers on a limited set of tiles are ruled out.
*Reason:* placement should be worth thinking about, and the player can repeat neighbor bonuses anywhere.

## 2027-01-01: Quintessence, tapping, placement rules

An alchemist's tower turns goods into quintessence, the currency of research. Tapping gives a building a short boost. The placement rules of the first version are those in [buildings.md](buildings.md).
*Reason:* surplus gets a use, tapping stays pleasant, rules stay few.

## 2027-01-01: Runs of 1 to 3 days with equal length

Later runs take as long as early ones, at most slightly longer.
*Reason:* 3 to 5 days was too long for the owner. Equal length keeps the rhythm.

## 2027-01-01: Shrines boost the whole island

*Reason:* very strong local boosts, like villages in Idle Kingdom Clicker, make all other tiles pointless and become the real limit. Tiles should be the limit.

## 2027-01-01: Research is permanent and has its own currency

It unlocks buildings and perks per building type, and costs time plus a magical currency.
*Reason:* it should feel like alchemy and like lasting progress, not like another way to spend gold.

## 2027-01-01: No cap on time away

Replaces the cap in the brief.
*Reason:* a cap mainly forces people to come back. Our goods stop at their store limit anyway, and renown depends on residents.

## 2027-01-01: Renown comes only from residents

Their number and met needs count. Promoting residents never lowers it.
*Reason:* the best way to a good reset is a good town.

## 2027-01-01: Worlds, story and name

Total renown unlocks worlds and is never spent. An heir sails to a new island at each reset. The name stays Dynasty Reborn, the game is in English.
*Reason:* the story turns the reset into a new chapter.

## 2027-01-01: Terrain, and few placement rules

The island has heights and details. At most one hard placement rule per building. A world changes the look strongly, a seed only slightly.
*Reason:* placement should have some strategy without becoming work.

## 2027-01-01: Goods and resources

The first version has wheat, flour and bread, and gold as currency. Later, other resources are needed as well. Store limits grow with every collection building. Unmet needs never destroy anything.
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
