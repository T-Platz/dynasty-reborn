# Step 3: the island you can play on

**Goal:** the first version you can play on a phone. Buildings are still simple shapes, but everything works: looking around, building, upgrading, claiming land, coming back later.

Waves: **1** 3.1 to 3.5 · **2** 3.6 to 3.10 · **3** 3.11 · **4** 3.12 to 3.16 · **5** 3.17

For 3D, load the skill `mint-threejs:threejs-game` and use its kit where it fits. For screens, load `frontend-design:frontend-design`.

## 3.1 The running game

**Needs** step 2 · **Files** `src/game/game.ts`, `src/game/storage.ts`, tests

Connects the rules with the real world: clock, storage, events. No 3D and no menus.

**Do**
- `createGame(...)` fills the `Game` of the [contract](../architecture.md). Clock and storage are passed in, so that tests can use false ones.
- While the game is visible, one second of the economy per real second. After a gap of more than 5 seconds, for example because the phone slept, `advance` takes over. After more than one minute the event `returned` carries the report.
- A clock that was set back counts as zero time.
- Saves every 10 seconds, after every action, and when the page is hidden or closed. iPhones give no second chance.
- Two places for saving, used in turn. On start, the newest one that can be read wins. All keys start with the name of the game, because other pages on the same address share the storage.
- Every new text is read back with `fromText` before it replaces an older save. So a number that went wrong can never cost a town.
- New saves get `version: VERSION` from `economy/save.ts`. A save from a world that `data/worlds.ts` does not know is refused.
- `act` does not call `prepare`: the game does it after every action except a speed-up.

**Done when**
- Tests with a false clock cover: normal play, phone asleep for 8 hours, clock set back, crash while saving, storage full or blocked.
- After importing a bad text, the running town is unchanged.

## 3.2 Camera and gestures ⚠

**Needs** 2.1 · **Files** `src/view/gestures.ts`, `src/view/camera.ts`, tests, `demos/camera.html`, `checks/gestures.mjs`

How the game feels in the hand is decided here.

**Do**
- `gestures.ts` turns finger events into tap, hold, drag and zoom. It is pure and testable.
- **Drag:** the spot under the finger stays under the finger. A short glide after letting go.
- **Zoom:** pinch, or tap twice and drag with one thumb. Between about 4 and 14 tiles across, at the start 5 to 6.
- **Tap** works at once and does not wait for a second one. **Hold** starts after a third of a second without moving.
- From one finger to two and back without a jump. The island can never be lost from sight.
- Fixed angle from above. Turning may come later, so keep the angle in one place. Slight perspective with a narrow lens, like looking at a board game.
- The page itself never scrolls, zooms or selects text.

**Done when**
- Tests replay recorded finger movements for every gesture, including unclean ones.
- In the demo, the spot under the finger is off by at most 2 points after a long drag and after a pinch.

## 3.3 The island in 3D

**Needs** 2.1, 2.9 · **Files** `src/view/island.ts`, `demos/island.html`

**Do**
- One mesh for all tiles, colored by corner. Three heights in low steps with beveled edges. Coast and sea with a lighter ring of shallow water.
- Claimed land looks fresh, unclaimed land paler. Claiming changes only the colors, not the mesh.
- Tiles that can be built on are easy to tell from forest, rock and beach. Trees and rocks themselves come in step 4; simple placeholders are enough.
- At most 15,000 triangles and 5 draw calls.

**Done when**
- The demo shows five seeds one after the other. On each picture, a stranger can tell plain, hill, forest, rock and beach apart.
- No hill hides the tile behind it.

## 3.4 Frame and style of the screen

**Needs** 2.1, 2.3 · **Files** `src/ui/frame.ts`, `src/ui/sheet.ts`, `src/ui/format.ts`, `src/ui/icons.ts`, `src/ui/style.css`, `src/data/texts.ts`, test, `demos/frame.html`

The look of all menus, and the parts they are made of.

**Do**
- Colors, type and spacing that suit the models: cream, dark timber, wine red. Warm and calm, like a good board game.
- **Top, only for reading:** gold with gain per minute, residents, bread.
- **Bottom, for the thumb:** Build, Land, Town, Menu.
- A sheet that slides up from the bottom, for all panels. It closes by swiping down or tapping the map, and always leaves the upper half of the map visible.
- Buttons, switches and bars as small building blocks. The icons are ready in `src/ui/icons/`; `icons.ts` offers them by name.
- `format.ts`: short numbers (1.2K, 3.4M and so on without end) and times ("3 h 20 min").
- `texts.ts` with one section for each panel of this step, so that others can fill theirs without conflicts.

**Done when**
- The demo looks right in both modes of the bench: nothing under the notch or the home bar.
- Numbers do not jump sideways while they change.

## 3.5 Trial: a simulated iPhone 18 Pro on GitHub

**Needs** 2.2 · **Files** `.github/workflows/iphone.yml`, `scripts/iphone.mjs`

GitHub has computers with Apple's iPhone simulator, including the iPhone 18 Pro with the real Safari. This would show errors that neither we nor 2.2 can see.

**Do**
- A job of its own on the `xcode-27` runner: start the simulator, open the built page in Safari, take a picture, try one tap and one drag through Safari's own remote control, collect errors.
- GitHub can start a job by hand only when its file is on `main`. Until then it runs on every push that changes this file.
- Find out how long it takes, how reliable it is, and whether it is free for this repository. There are reports of simulators that hang on recent images.

**Done when** (the coordinator starts it)
- Either it works 5 times in a row in under 15 minutes, and we run it before every merge to `main`.
- Or it does not. Then it is removed, and [decisions](../decisions.md) says why.

## 3.6 From finger to tile

**Needs** 3.2, 3.3 · **Files** `src/view/pick.ts`, `src/view/highlight.ts`, `src/view/modes.ts`, tests, `demos/pick.html`

**Do**
- `tileAt` finds the tile under a point on the screen, with the right height. Pure math, without searching the mesh. `screenOf` is the way back.
- Five layers of highlights: fits, chosen, range, claim, problem. Each has its own color and its own pattern, so that colors alone are not needed. One draw call per layer.
- `modes.ts`: exactly one mode is active and receives taps and holds. Switching tidies up after the old one.

**Known from earlier items**
- `tap` arrives for every single tap, also quick ones and with two thumbs, even while another finger is still down. There is no double tap: the first half of "tap, touch again and drag" counts as a tap as well. So a tap on the map alone must never cost anything.
- `hold` has the stages start, on, end and lost. On "lost" choose nothing.
- The camera gets the middle of every tile as `land`, and `heightAt` for the hills. `tile.ts` and `island.ts` know both.

**Done when**
- For every tile of 20 islands, its middle and six points near its edge lead back to the same tile, at three zoom levels.

## 3.7 Buildings in 3D, simple

**Needs** 3.3 · **Files** `src/view/instances.ts`, `src/view/buildings.ts`, `src/view/looks/`, `demos/buildings.html`

**Do**
- `instances.ts` draws many copies of one shape with one draw call, and can add, move and remove copies while the game runs.
- `buildings.ts` follows the event `town` and changes only what is different.
- One file per building type in `looks/`, as in the contract. For now built from simple shapes, but recognizable: a mill has sails, a bakery a chimney.
- Step 4 replaces these files one by one, so everything it needs must already work here: houses in steps, sails that turn as fast as the mill is busy, and fields that leave out the edge between each other.
- New and upgraded buildings bounce briefly.
- `ghost` shows a building before it is placed.

**Known from earlier items**
- `sizes.ts` has the measures: `TILE_RADIUS`, `topOf(tile)` for the height of the ground, and `FLAT_RADIUS`, up to which a tile is flat. A building stays inside that.
- The camera looks down at 48 degrees with a lens of 18 degrees. The demo uses `createCamera` and the real island.

**Done when**
- The demo shows all seven types side by side, and a stranger names at least six. It also shows a house in two steps, a busy and an idle mill, and three fields that touch.
- 200 buildings need at most 20 draw calls. Adding one takes less than 2 milliseconds.

## 3.8 Building panel

**Needs** 3.1, 3.4 · **Files** `src/ui/building-panel.ts`, its section in `src/data/texts.ts`, `demos/building-panel.html`

**Do**
- Opens for one building: name, level, what it makes per minute, how busy it is.
- If it is not fully busy, one plain sentence says why and what would help: "Flour stays in the yard. The storehouse nearby is overloaded."
- Houses show residents and whether a marketplace is near. Storehouses show how much of their power is used. Farms show their fields.
- A button for the next level with price and gain. Small buttons for moving and removing; removing asks first. The move button only calls a function that is passed in.
- Changes every second without losing a tap that is just happening.

**Not here:** the menu on a long press (3.12), the moving itself (3.13).

**Known from earlier items**
- About every third level brings no extra gold right away, because another building is the limit. The panel must not promise gold then. It shows what this building can do afterwards, and says in a few words what holds the town back.
- How a panel is opened, filled and updated is described at the top of `src/ui/sheet.ts` and `frame.ts`.
- As a Safari tab, half a screen is only 340 points high. The main action must be visible there without scrolling.

**Done when**
- The demo shows every type in every state, with each sign.

## 3.9 Town panel

**Needs** 3.1, 3.4 · **Files** `src/ui/town-panel.ts`, its section in `src/data/texts.ts`, `demos/town-panel.html` · **Read** [resources](../resources-and-chains.md), [population](../population.md)

**Do**
- On top the bottleneck in one sentence, with a button "Show me" that leads to the building or the problem on the map.
- For each good: made against used per minute as two bars, and how full the store is.
- Residents: how many, and "Bread 80%". If houses have no marketplace, a line says how many, and a tap marks them on the map.

**Done when**
- The demo shows a healthy town, a hungry town, a full store and an empty island.
- The bottleneck can be understood without knowing the game.

## 3.10 Welcome back

**Needs** 3.1, 3.4 · **Files** `src/ui/return-card.ts`, its section in `src/data/texts.ts`, `demos/return-card.html`

**Do**
- After more than one minute away: how long, how much gold, what was made, and one useful hint, for example which store was full first.
- One tap closes it. It never covers the gold counter, which counts up visibly.

**Known from earlier items**
- The card belongs into `frame.tray`, the place above the buttons. A sheet would close at the first tap on the map.

**Done when**
- The demo shows 2 minutes, one night and 3 weeks.

## 3.11 The parts come together

**Needs** 3.1, 3.2, 3.4, 3.6, 3.7, 3.8, 3.9, 3.10 · **Files** `src/main.ts`, `src/view/view.ts`, `index.html`, the prepared files named below, `checks/look-around.mjs`

Until now every part lived on its own demo page. From here on there is one real page, and the next items work on it side by side.

**Do**
- `view.ts` joins island, camera, picking, highlights and buildings into the `View` of the contract.
- `main.ts` starts a new town or the saved one, draws it and opens the panels: "Town" the town panel, a tap on a building its panel, a return the welcome card.
- For 3.12 to 3.16 it prepares their files, almost empty but already connected: `src/ui/upgrade-menu.ts`, `build-bar.ts`, `place-mode.ts`, `land-mode.ts`, `look-mode.ts`, `src/view/boost.ts`, `signs.ts`. So none of these items has to touch `main.ts`.
- With `?test` in the address, the page offers game and view to the checks. So a check can load any town and ask where a tile is on the screen.
- If the town cannot be kept (`game.storage`), one sentence below the top bar says so and stays: storage blocked or full, or the town goes on in another tab, then with a button "Reload". Nobody may play for an hour and lose it without a warning.

**Known from earlier items**
- The stage gets `fog: null`, because the camera stands farther away than the fog begins. The sun needs a `shadowRadius` of about 40.
- When a sheet opens or closes, `cover(top, bottom)` of the camera gets the final height once, then `keepVisible(spot)`, but only about 0.3 seconds after the last tap. Otherwise a second quick tap hits something else.
- The camera says whether anything moves. Draw only then, or when the town changes: this saves battery. The loop of the kit always draws.
- Menus need `touch-action: manipulation`.
- Order of things: `createPicker(island, () => camera, standing)` gives `land` and `heightAt` to the camera; gestures go to `camera.handle`, then to `modes.gesture`. After `show()` the page has to draw once, because the camera knows nothing of marks.
- `standing` tells the height and radius of the building on a tile, so that a tap on a roof means this building and not the tile behind it. Good values are in `pick.ts`. A building that is only shown as a ghost does not count.
- After loading or a new start, create the buildings anew. Otherwise the whole town bounces.
- Buildings: `show(run.buildings)` on `town`, `setRunning(overview.buildings)` every second, `update(seconds)` every frame. It says whether something moves.
- First subscribe to the events of the game, then call `start()`. `loaded` also means: draw and refresh the top bar. Read `game.run` and `game.overview` anew each time.

**Done when**
- The check loads a town, drags, zooms, opens each panel by touch, and finds the town again after reloading the page.
- The seven tiles and the title of the old test page are gone.

## 3.12 Upgrade menu

**Needs** 3.11 · **Files** `src/ui/upgrade-menu.ts`, `src/ui/building-panel.ts` (the button), its section in `src/data/texts.ts`, `checks/upgrade.mjs`

**Do**
- A tap buys one level. A long press opens the menu above the button: up to three sensible goals and "max", each with price and result. A small arrow hints at it.
- The finger may slide from the button to a choice and let go there, or tap it afterwards.
- A switch "all of this type" shows how many buildings there are and the total price.
- What is too expensive is gray but still shows its price.
- Milestones are marked, because they double the effect.

**Known from earlier items**
- `frame.popup(menu, button)` is the place for the menu. Remove it in `closed()` of the panel.
- A button with `data-hold` neither scrolls nor closes the sheet while it is held.
- After a hold, a `click` still follows when the finger lifts. It must not buy a level on top.

**Done when**
- From level 35, the menu offers 40, 50, 100 and max.
- The check covers tap, long press, sliding and letting go outside. No text gets selected, no system menu opens.

## 3.13 Building and moving

**Needs** 3.11 · **Files** `src/ui/build-bar.ts`, `src/ui/place-mode.ts`, section in `src/data/texts.ts`, `checks/build.mjs` · **Read** [buildings](../buildings.md) ("One action per gesture")

**Do**
- "Build" opens a row with the seven buildings: picture, price, how many you have. What is too expensive is gray.
- After choosing, fitting tiles light up. If no tile fits, one sentence says what is missing: "A mill needs a hill. Claim one first."
- A tap on a tile shows the building there, with its range and everything it would be connected to. Another tap elsewhere moves it. A large button near the thumb confirms.
- Fields and houses stay chosen for the next one. The others return to the map.
- Moving, started from the building panel, works in the same way.

**Known from earlier items**
- The row of buildings belongs into `frame.tray`. `demos/frame.html?row` shows its look.
- For a building that is being moved, `fits` and `fittingTiles` take its id.
- `ghost(type, hex, { fits, moving })` shows the building beforehand. Call it again after the town has changed. Look whether the preview can still be told from a finished building, together with the mark "chosen".

**Done when**
- The check builds all seven types and moves one, by touch only.
- Each refused tile gives the right reason.
- Ten fields in a row take less than 30 seconds.

## 3.14 Claiming land

**Needs** 3.11 · **Files** `src/ui/land-mode.ts`, section in `src/data/texts.ts`, `checks/land.mjs`

**Do**
- "Land" lights up all tiles that can be claimed and shows the price once, at the button.
- A tap chooses a tile and says what it is good for. Confirming claims it. The mode stays active.
- The new tile changes its color in a short wave.

**Known from earlier items**
- The price and the button belong into `frame.tray`, see `demos/frame.html?mode`.
- `showLand` takes the whole land and repaints only what changed, in less than a millisecond.

**Done when**
- The check claims five tiles in a row by touch. The price rises each time and is right.

## 3.15 Speeding up by touch

**Needs** 3.11 · **Files** `src/ui/look-mode.ts`, `src/view/boost.ts`, `checks/boost.mjs` · **Read** [resources](../resources-and-chains.md) ("Tapping")

**Do**
- In normal mode a tap on a building opens its panel and speeds it up. Holding speeds it up continuously.
- Works for farm, mill and bakery. For others, only the panel opens.
- The building bounces with every push. A ring around it shows how long it lasts.
- Dragging the map never speeds anything up by accident.

**Known from earlier items**
- The second tap must not hit the panel that the first one opened. So a producer's panel opens about 0.3 seconds after the tap, and only if no further tap follows: whoever taps quickly wants speed, not a panel. Other buildings open it at once.
- Holding for 3 seconds already fills up the speed-up. After that the ring stays full.
- `hold(hex, seconds, stage)` tells every stage of a hold, so the mode knows when it ends or is lost.

**Done when**
- Holding for 5 seconds has the same effect as tapping quickly for 5 seconds.
- The check proves that a drag that starts on a building only moves the map.

## 3.16 Signs above buildings

**Needs** 3.11 · **Files** `src/view/signs.ts`, `checks/signs.mjs`

**Do**
- A small sign above every building that has a problem, with the icon from `icons.ts`. It always has the same size on the screen.
- It appears only after the problem has lasted 3 seconds, so that nothing flickers. `overview` already takes care of that.
- "Store full" looks calm, real problems catch the eye.
- All signs together need one draw call.

**Known from earlier items**
- The view may not use `ui`. So the icons are handed over when the signs are created.

**Done when**
- In a town with 100 buildings, all problems can be found at a glance, and nothing blinks.

## 3.17 The first session

**Needs** everything above · **Files** `src/main.ts`, `checks/first-session.mjs`, small corrections wherever needed

**Do**
- Play from an empty island as a new player would, and repair what does not fit together.
- The check plays a first session by touch: house, marketplace, storehouse, farm, field, mill, bakery, first bread, first upgrade, one tile of land. Then it reloads the page and finds everything as before.
- Measure start time, draw calls and triangles. With `?stats` in the address, a small line shows them together with the pictures per second. Our machine has no graphics card, so only the owner's iPhone can tell how smooth it really is.

**Done when**
- The check passes in both modes, and with Safari's engine on GitHub.
- The game starts in less than 3 seconds.
- The coordinator has played it with the bench and looked at every screen. Then the project owner sees the pictures, gives the OK to publish, and tries it on their phone with the [list for the iPhone](on-the-iphone.md).
