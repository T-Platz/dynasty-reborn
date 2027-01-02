# Architecture

How the code is cut into parts, so that several agents can work on it at the same time. The types below are a contract. Item 2.3 of the [plan](plan.md) puts them into code; from then on the code is the truth and this page explains why it is built that way.

## Parts

Each part may use only the parts above it.

| Folder in `src/` | Job |
| --- | --- |
| `data` | Numbers and texts, no logic |
| `grid` | Hex math |
| `island` | World and seed become tiles |
| `economy` | All rules: links, production, prices, time away, actions, saving |
| `sim` | Simulated player, only for tests and reports |
| `game` | The running game: clock, storage, events |
| `view` | 3D: island, buildings, camera, signs |
| `ui` | HTML/CSS: bars, panels, cards |
| `main.ts` | Puts everything together |

## Rules

- **The first five parts are pure.** No Three.js, no browser, no clock, no random numbers. Time and seeds come in as parameters. So everything about the economy can be tested in milliseconds. A test guards this.
- **The state of a run is plain data** and is saved as it is. Only `act` and `tick` change it.
- **One place for multipliers:** `economy/rates.ts`. Renown, research and shrines will be added there later and nowhere else.
- **View and UI never calculate the economy.** They show what `overview` says.
- **UI does not know Three.js.** It uses the small `View` interface.
- **All texts are in one file,** `data/texts.ts`, with one section per part of the screen.
- **No numbers in tests.** Tests of rules read them from the data files, so that a new balance does not break them.

## Contract

```ts
// data
type Good = "wheat" | "flour" | "bread";
type BuildingType = "farm" | "field" | "mill" | "bakery" | "storehouse" | "house" | "marketplace";

interface BuildingData {
  price: { first: number; growth: number };                       // every further one costs more
  levels?: { first: number; growth: number };                     // missing: has no levels
  rule?: { on: "plain" | "hill" } | { touches: BuildingType };    // one field, so never more than one rule
  makes?: { good: Good; perMinute: number; from?: { good: Good; amount: number } };
  perField?: number;                                              // farm: extra output per touching field
  collects?: { perMinute: number; room: number };                 // storehouse: collecting power, store limit
  residents?: number;                                             // house
}

// island
interface Tile { hex: Hex; height: 0 | 1 | 2; cover: "none" | "forest" | "rock" }   // coast, plain, hill
interface Island { world: string; seed: number; tiles: Map<string, Tile>; start: Hex[] }
generateIsland(world: World, seed: number): Island;
buildable(tile: Tile | undefined): boolean;                       // plain or hill without cover, in island/tile.ts

// economy: state
interface Building { id: number; type: BuildingType; hex: Hex; level: number; yard: number; boost: number }
interface Run {
  world: string; seed: number; seconds: number; gold: number; store: Record<Good, number>;
  land: Hex[]; buildings: Building[]; nextId: number;
}
interface Forever {}                                              // renown and research come here later
interface Settings { sound: boolean; lessMotion: boolean }
interface Save { version: number; savedAt: number; run: Run; forever: Forever; settings: Settings }
type Check = { ok: true } | { ok: false; why: Why };              // Why: a fixed list of reasons

// economy: rules
effect(level): number;  nextMilestone(level): number;  goals(level): number[];
buildingPrice(type, owned): number;  levelPrice(type, from, to): number;
affordableLevels(type, from, gold): number;  landPrice(claimed): number;
findLinks(buildings): Links;
fits(island, run, type, hex, moving?): Check;  fittingTiles(island, run, type, moving?): Hex[];
claimable(island, run, hex): Check;  claimableTiles(island, run): Hex[];
share(offers, wants, links, move): void;
newRun(island): Run;                                             // without a building
act(island, run, action): Check;                                  // everything or nothing
prepare(run, forever): Ready;                                     // links and rates; again after every action except boost
tick(run, ready, flows): void;                                    // exactly one second
advance(run, forever, seconds): AwayReport;
overview(run, ready, flows, before?): Overview;                   // `before`: the last one, to smooth the numbers
toText(save): string;  fromText(text): { save: Save } | { why: Why };

type Action =
  | { do: "build"; type: BuildingType; hex: Hex } | { do: "move"; id: number; hex: Hex }
  | { do: "remove"; id: number }                  | { do: "upgrade"; ids: number[]; to: number | "max" }
  | { do: "claim"; hex: Hex }                     | { do: "boost"; id: number; seconds: number };

interface Overview {
  goldPerMinute: number;
  goods: Record<Good, { stock: number; limit: number; made: number; used: number }>;   // made and used per minute
  residents: { all: number; withMarketplace: number; breadShare: number };             // share from 0 to 1
  buildings: Map<number, { running: number; sign: Sign | null }>;                       // running from 0 to 1
  bottleneck: { kind: "making"; good: Good } | { kind: "collecting" | "marketplace" | "houses" };
}
type Sign = "noGoods" | "notCollected" | "noStorehouse" | "storeFull" | "noFarm" | "noMarketplace";

interface AwayReport {
  seconds: number; gold: number; made: Record<Good, number>;
  first: { good: Good; became: "full" | "empty" } | null;         // the good that ran full or empty first
}

// game
interface Game {
  readonly island: Island; readonly run: Run; readonly overview: Overview; readonly settings: Settings;
  act(action: Action): Check;
  on(event: "second" | "town" | "land" | "returned" | "loaded", listener): () => void;
  exportText(): string;  importText(text: string): Check;  startAnew(): void;
}

// view: all the UI knows about 3D
interface View {
  tileAt(x: number, y: number): Hex | null;
  screenOf(hex: Hex): { x: number; y: number };
  show(layer: "fits" | "chosen" | "range" | "claim" | "problem", hexes: Hex[]): void;
  ghost(type: BuildingType | null, hex?: Hex, options?: { fits?: boolean; moving?: number }): void;
  // `moving`: the id of a building whose old place stays empty meanwhile.
  // A ghost does not follow the town: call it again after the town has changed.
  moveTo(hex: Hex): void;
  stats(): { calls: number; triangles: number };
}
interface Mode {
  tap(hex: Hex | null): void;
  hold?(hex: Hex, seconds: number, stage: "start" | "on" | "end" | "lost"): void;   // "lost": choose nothing
  leave(): void;
}

// view: what stands on a tile, one file per building type in view/looks
interface Look {
  shapes: Record<string, BufferGeometry>;                         // each one is one draw call, colors in the corners
  parts(building: Building, touching: Building[], flat: readonly boolean[]): Part[];
  // may depend on level, tile and neighbors. `touching`: all buildings next door, at whatever height.
  // `flat`: for each side of the tile, in the order of `DIRECTIONS`, whether the ground stays level across it.
}
interface Part { shape: string; x?: number; z?: number; turn?: number; spins?: boolean }   // spins: as fast as the building is busy
```

`data` knows no other part, not even as a type. So `World` cannot contain a `Hex`, and texts for `Why` and `Sign` are matched up in `ui`.

Types that are not spelled out here belong to the item that builds them: `World` (2.9), `Links` (2.5), `Ready` and `Flows` (2.10). The list of reasons in `Why` is settled in 2.3.

## One second of the economy

Every producer has a small **yard** for its finished goods. The yard is what makes the calculation simple: nobody has to know in advance what others will take.

1. Residents with a marketplace eat from the store. If there is too little, all get the same share.
2. Everybody pays the base tax. Fed residents pay more, in step with their share.
3. Producers work in the order of the chain. Each takes what it needs to be fully busy: first from the yards of neighbors, then from the store if a storehouse is in range. What it makes goes into its own yard. A full yard stops it.
4. Storehouses collect what is left in the yards within range, limited by their collecting power and the room in the store.

Direct neighbors fetch before the storehouses collect. That alone gives "neighbors first" and "nothing is thrown away".

**When a limit shrinks,** for example because a storehouse was removed, what lies above it stays until it is used. Until then nothing is added.

Wherever several give to several, `share` splits fairly: in rounds, each giver offers its goods in proportion to what the takers still want.

**When storehouses collect, they are the givers:** they offer their power, and the yards want it for their goods. So an overloaded storehouse takes the same part of every yard and slows all its producers equally. With the yards as givers, it would take the same amount from a small farm as from a large one, and only the large one would be slowed.

**When a good hardly fits into the store any more,** all its yards within reach of a storehouse offer the same part of what they hold. Power that this leaves free goes to the other goods.

**What is needed for a second** is kept in `Ready`: who works with whom, every rate and every limit. It holds positions instead of buildings, so it stays right until the town changes and also fits a copy of the run. **What happened in the last second** is kept in `Flows`, by the id of the building: how much it could make, how much fitted into its yard, how much it made, and why goods stayed behind. Both are described in `economy/tick.ts`.

**Why goods stay behind** is always one reason, as long as a storehouse is in range. If the store is more than 90% full, it is the store: more collecting power would only fill it sooner. Otherwise the storehouses are too weak. The store rarely gets completely full, because other goods compete for the same power.

## Time away

Playing every second of a long absence would take too long, so `advance` jumps:

1. Play one minute, second by second, and note how much every stock, every yard and the gold changed.
2. Compare it with the minute before and jump ahead: as many whole minutes as fit before the next turning point, minus one, but only as far as the pace can be trusted. Turning points are:
   - A stock or a yard runs empty, reaches its limit or falls back below it.
   - The store has less room left for a good than what waits of it in the yards.
   - A speed-up from tapping ends.
3. Go on until the time is used up. Play the last seconds singly.

**How far the pace can be trusted** follows from how much it bent between the two minutes. If it goes on bending like that, a jump may be off by a millionth of the limit, and nothing may overshoot the point where it comes to rest. A steady town bends only by rounding and jumps to its next turning point at once.

**Some towns hardly ever settle,** mostly those with very uneven levels: an overloaded storehouse takes the same part of every yard, so a yard nears its balance more and more slowly and can drift for weeks. So the allowed error doubles with every 40 minutes that had to be played. Such a town gets a slightly rougher result instead of endless work, and every absence comes to an end.

**Fractions of a second** stay in `run.seconds` and count as soon as they have become a whole second. So many short absences lose nothing.

**Measured:**
- 8 hours in 681 random towns, a quarter of them with levels up to 1,500: gold is off by less than 0.01%, each stock by less than 0.1% of its limit. Single very uneven towns in larger searches were slightly above that, the worst 0.12%.
- A year takes at most 0.7 seconds in 600 such towns with 20 to 200 buildings, and 0.3 seconds in 300 towns with levels up to 20. Half of them need less than 0.05 seconds. A phone is probably 2 to 3 times slower. That is an estimate, not measured.
- Known weakness: if a slow drift turns the whole town around after many days, the moment is not met exactly. The worst town found, with 139 buildings and levels up to 1,500, was 18% off in gold after 10 days (seed 1275 of a throwaway generator that is not in the repository). One that can be made again: `randomTown(50047, 1, 90)` in `away.test.ts`, a stock 2.4% off after 14 days. Seven other difficult towns stayed below 0.001% in gold and 0.2% in stocks.

Traps that showed up:
- Yards must take part in the jump.
- A yard that fills very slowly is not a reason to keep waiting.
- A small yard counts as much as a large one. Comparing it with all yards of its good was faster, but put a stock off by 0.4% after 8 hours.
- Speed-ups that end and limits that shrank below the stock are turning points too. Without them, half of the towns were wrong, with gold off by up to 47%.
- "Two minutes changed the same, so jump" is not enough. Even a difference of a billionth is stretched over months. With averages over half an hour for towns that do not settle, gold was off by up to 50% after two weeks.

## How a tap travels

Gesture > tile > current mode > action > event > 3D and menus. Only one mode is active: looking around, placing, moving or claiming. It decides what a tap means. So a new feature adds a mode and does not touch the others.

## Demo pages

Every part that can be seen has its own page in `demos/`, with fixed data. It shows the part alone, can be photographed and is not part of the finished game.
