# Step 5: a finished first version

**Goal:** somebody who has never heard of the game can install it, understands it, and keeps their town for good.

Waves: **1** 5.1 to 5.4 · **2** 5.5, 5.6 · **3** 5.7, 5.8 · **4** 5.9

New parts are connected with one line in `src/main.ts`.

## 5.1 Menu

**Needs** step 4 · **Files** `src/ui/menu.ts`, section in `src/data/texts.ts`, `checks/menu.mjs`

**Do**
- Sound on and off, less motion on and off.
- **Save as text:** copy, or hand over to another app. **Load from text:** paste or choose a file. Before loading, it shows what is inside: days played, residents, gold. This also helps when someone pastes two saves at once: the longest one is read.
- **Start anew:** asks twice and offers to save as text first.
- Thanks to Quaternius and Kenney, licenses, version number.
- **Undo:** the game keeps the town that was replaced by loading or starting anew. One button brings it back. A text that could not be read at the start can be copied from here as well.
- In a tab whose town goes on elsewhere, loading and starting anew are not kept. The menu says so.

**Done when**
- The check moves a town from one browser to another by text.
- Nothing in this menu can destroy a town with a single tap.

## 5.2 Sounds

**Needs** step 4 · **Files** `src/game/sound.ts`, `src/kit/feel.js` (sound part of the kit), demo

**Do**
- Short, warm sounds without files: building, upgrading, milestone, claiming, speeding up, refusal, welcome back. Repeated sounds vary a little.
- Quiet background of wind and sea that changes with zoom.
- Sound starts with the first touch and is silent when the iPhone is switched to silent or another app plays music.

**Done when**
- Ten upgrades in a row are pleasant, not annoying. The project owner decides.

## 5.3 Installable and offline

**Needs** step 4 · **Files** `public/manifest.webmanifest`, `public/icons/`, `src/service-worker.ts`, `vite.config.ts`, `index.html`, `checks/offline.mjs`

**Do**
- Manifest with relative paths, portrait, full screen. Icon made from our own models, in all sizes iPhones and Android need.
- A small service worker of our own stores every file of a version when it is first opened. A new version loads quietly in the background and is used at the next start. Never half old and half new.
- A hint in the menu when a new version is ready.

**Done when**
- The check opens the game, cuts the network, reloads and plays on.
- An update from one version to the next works with an existing save, and so does skipping a version.
- It works in the subfolder of GitHub Pages.

## 5.4 Easy to read and use

**Needs** step 4 · **Files** `src/ui/*.css`, small corrections in `src/ui/`, `checks/readable.mjs`

**Do**
- Enough contrast for sunlight, sizes as in [how we work](how-we-work.md), larger text if the phone is set to it.
- Every sign and every color has a second feature, such as a shape or a word.
- Menus can be used with a screen reader. Less motion where the phone asks for it.
- On its side, the phone shows a friendly request to turn it back.

**Done when**
- A check measures contrast and sizes on all panels.

## 5.5 First steps

**Needs** 5.1, 5.4 · **Files** `src/ui/first-steps.ts`, section in `src/data/texts.ts`, `checks/first-steps.mjs`

**Do**
- Seven short hints, one sentence each, that lead to the first bread and the first upgrade. Each points at the one thing to tap and disappears when it is done.
- The player acts for real. Whoever does something else is not stopped; the hint waits.
- Can be skipped. Goes on after closing the game.
- After that, one single hint each for: first overloaded storehouse, first milestone, first return.

**Done when**
- The check follows only the hints and gets its first bread in under 3 minutes.
- Somebody who does not know the game gets there without asking. The project owner finds a test person.

## 5.6 At home on the iPhone

**Needs** 5.1, 5.3 · **Files** `src/ui/install-hint.ts`, `index.html`, section in `src/data/texts.ts`

**Do**
- Explain how to put the game on the home screen, once, after the second visit, with pictures of the real symbols.
- Say clearly that the installed game starts with an empty store, because iPhones keep its data apart from Safari. Offer to take the town along as text, in two taps.
- Ask the browser to keep the data for good.
- Notch, home bar, status bar, swiping back at the left edge, long press: nothing of the system gets in the way.

**Done when**
- The project owner has installed it on their iPhone, taken a town along, and played without network.

## 5.7 Endurance test

**Needs** 5.5, 5.6 · **Files** `checks/endurance.mjs`, corrections wherever needed

**Do**
- Weeks of play in fast motion, with random actions, pauses, clock changes, closed pages in the middle of saving.
- Saves from every version since step 3 still load.
- Look for anything that grows without end: memory, size of the save, time per second of the economy.

**Done when**
- Nothing breaks, and every problem found has its own test.

## 5.8 Second balance

**Needs** 5.5 · **Files** the numbers in `src/data/`, [resources](../resources-and-chains.md)

**Do**
- The project owner plays for two or three days. What was boring, unclear or too slow?
- Adapt numbers and the goals of 2.15 to it.

**Done when**
- The owner would go on playing.

## 5.9 Ready

**Needs** everything above · **Files** `README.md`, vault

**Do**
- Go through the brief point by point and check each one in the finished game.
- Update the vault, above all status, roadmap and decisions.
- Publish, with the owner's OK. Then plan prestige.

**Done when**
- Every point of the first version in the [roadmap](../roadmap.md) is checked off or has a reason why not.
