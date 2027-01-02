import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { BOOST, FREE_HOUSES, REFUND_SHARE, RESIDENTS, START_GOLD } from "../data/rules";
import { hexKey, neighbors, tilesWithin, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import { act, newRun } from "./actions";
import { affordableLevels, buildingPrice, landPrice, levelPrice } from "./prices";
import type { Action, Building, Run, Why } from "./types";

const SIGNS: Record<string, Pick<Tile, "height" | "cover">> = {
  "~": { height: 0, cover: "none" }, // coast
  ".": { height: 1, cover: "none" }, // plain
  "^": { height: 2, cover: "none" }, // hill
  T: { height: 1, cover: "forest" },
};

const at = (q: number, r: number): Hex => ({ q, r });

/** One line per r, one sign per q. Each line is drawn half a tile further right, as the tiles lie. */
function draw(text: string, start: Hex[]): Island {
  const tiles = new Map<string, Tile>();
  text.trim().split("\n").forEach((line, r) => {
    line.trim().split(/\s+/).forEach((sign, q) => {
      const ground = SIGNS[sign];
      if (ground) tiles.set(hexKey({ q, r }), { hex: { q, r }, ...ground });
    });
  });
  return { world: "test", seed: 7, tiles, start };
}

const island = draw(
  `
  . . . . ~
   . . . ^ T
    . . ^ . .
     . . . . .
`,
  [at(0, 0), at(1, 0), at(0, 1), at(1, 1), at(2, 1), at(3, 1), at(2, 2)],
);

const types = Object.keys(BUILDINGS) as BuildingType[];
const withLevels = types.filter(type => BUILDINGS[type].levels);

/** A run on the drawn island with gold to spare. */
function rich(gold = 1e6): Run {
  return { ...newRun(island), gold };
}

/** A run with these buildings, wherever they stand, and all at the given level. They get the ids 1, 2, ... */
function town(gold: number, ...buildings: [BuildingType, number][]): Run {
  const run = rich(gold);
  run.buildings = buildings.map(([type, level], i) => ({ id: i + 1, type, hex: at(i, 0), level, yard: 0, boost: 0 }));
  run.nextId = buildings.length + 1;
  return run;
}

function done(run: Run, action: Action, on = island) {
  expect(act(on, run, action), JSON.stringify(action)).toEqual({ ok: true });
}

/** Refused for this reason, and nothing has changed. */
function refused(run: Run, action: Action, why: Why, on = island) {
  const before = structuredClone(run);
  expect(act(on, run, action), JSON.stringify(action)).toEqual({ ok: false, why });
  expect(run).toEqual(before);
}

const levels = (run: Run) => run.buildings.map(building => building.level);

/** The same numbers from 0 to 1 in every run. */
function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("newRun", () => {
  it("owns the start area, the starting gold and nothing else", () => {
    expect(newRun(island)).toEqual({
      world: island.world,
      seed: island.seed,
      seconds: 0,
      gold: START_GOLD,
      store: { wheat: 0, flour: 0, bread: 0 },
      land: island.start,
      buildings: [],
      nextId: 1,
    });
  });

  it("does not share its land with the island", () => {
    const run = rich();
    const size = island.start.length;
    done(run, { do: "claim", hex: at(2, 0) });
    expect(island.start).toHaveLength(size);
    expect(newRun(island).land).toHaveLength(size);
  });
});

describe("build", () => {
  it("puts up a new building at level 1 for its price", () => {
    const run = rich();
    const hex = at(0, 0);
    done(run, { do: "build", type: "farm", hex });
    expect(run.buildings).toEqual([{ id: 1, type: "farm", hex: at(0, 0), level: 1, yard: 0, boost: 0 }]);
    expect(run.buildings[0]!.hex).not.toBe(hex);
    expect(run.nextId).toBe(2);
    expect(run.gold).toBe(1e6 - buildingPrice("farm", 0));
  });

  it("asks more for every further one of the same type only", () => {
    const run = rich();
    done(run, { do: "build", type: "farm", hex: at(0, 0) });
    done(run, { do: "build", type: "bakery", hex: at(1, 0) });
    done(run, { do: "build", type: "farm", hex: at(0, 1) });
    expect(run.gold).toBe(1e6 - buildingPrice("farm", 0) - buildingPrice("bakery", 0) - buildingPrice("farm", 1));
    expect(run.buildings.map(building => building.id)).toEqual([1, 2, 3]);
  });

  it("gives the free house without gold and takes exactly the gold there is", () => {
    const run = rich(0);
    done(run, { do: "build", type: "house", hex: at(0, 0) });
    run.gold = buildingPrice("house", 1);
    done(run, { do: "build", type: "house", hex: at(1, 0) });
    expect(run.gold).toBe(0);
  });

  it("refuses when the gold is not enough", () => {
    const run = rich(buildingPrice("farm", 0) - 0.5);
    refused(run, { do: "build", type: "farm", hex: at(0, 0) }, "tooExpensive");
  });

  it("refuses every place that does not fit", () => {
    const run = rich();
    done(run, { do: "build", type: "bakery", hex: at(0, 0) });
    refused(run, { do: "build", type: "house", hex: at(4, 0) }, "notBuildable");
    refused(run, { do: "build", type: "house", hex: at(0.5, 0) }, "notBuildable");
    refused(run, { do: "build", type: "house", hex: at(Infinity, 0) }, "notBuildable");
    refused(run, { do: "build", type: "house", hex: at(2, 0) }, "notClaimed");
    refused(run, { do: "build", type: "house", hex: at(0, 0) }, "occupied");
    refused(run, { do: "build", type: "farm", hex: at(3, 1) }, "wrongGround");
    refused(run, { do: "build", type: "field", hex: at(1, 0) }, "missingNeighbor");
  });
});

describe("move", () => {
  it("is free and keeps level, yard and speed-up", () => {
    const run = town(0, ["farm", 7]);
    Object.assign(run.buildings[0]!, { yard: 3, boost: 5 });
    done(run, { do: "move", id: 1, hex: at(1, 1) });
    expect(run.buildings).toEqual([{ id: 1, type: "farm", hex: at(1, 1), level: 7, yard: 3, boost: 5 }]);
    expect(run.gold).toBe(0);
    done(run, { do: "move", id: 1, hex: at(1, 1) }); // its own tile counts as free
  });

  it("refuses an unknown id and every place that does not fit", () => {
    const run = rich();
    done(run, { do: "build", type: "farm", hex: at(0, 0) });
    done(run, { do: "build", type: "field", hex: at(1, 0) });
    refused(run, { do: "move", id: 9, hex: at(1, 1) }, "noBuilding");
    refused(run, { do: "move", id: 1.5, hex: at(1, 1) }, "noBuilding");
    refused(run, { do: "move", id: 1, hex: at(4, 0) }, "notBuildable");
    refused(run, { do: "move", id: 1, hex: at(2, 0) }, "notClaimed");
    refused(run, { do: "move", id: 1, hex: at(1, 0) }, "occupied");
    refused(run, { do: "move", id: 1, hex: at(3, 1) }, "wrongGround");
    refused(run, { do: "move", id: 2, hex: at(3, 1) }, "missingNeighbor");
  });
});

describe("remove", () => {
  it("gives back a share of the newest of its kind and of its levels", () => {
    const run = town(0, ["farm", 5], ["farm", 1], ["bakery", 1]);
    run.buildings[0]!.yard = 4;
    done(run, { do: "remove", id: 1 });
    expect(run.gold).toBe(REFUND_SHARE * (buildingPrice("farm", 1) + levelPrice("farm", 1, 5)));
    expect(run.buildings.map(building => building.id)).toEqual([2, 3]);
    expect(run.nextId).toBe(4);
    expect(run.store).toEqual({ wheat: 0, flour: 0, bread: 0 }); // the goods in its yard are gone
    run.gold = 0;
    done(run, { do: "remove", id: 2 });
    expect(run.gold).toBe(REFUND_SHARE * buildingPrice("farm", 0));
  });

  it("pays nothing for the free house but for its levels", () => {
    const plain = town(0, ["house", 1]);
    done(plain, { do: "remove", id: 1 });
    expect(plain.gold).toBe(0);
    const raised = town(0, ["house", 4]);
    done(raised, { do: "remove", id: 1 });
    expect(raised.gold).toBe(REFUND_SHARE * levelPrice("house", 1, 4));
  });

  it("refuses an unknown id", () => {
    const run = town(0, ["farm", 1]);
    refused(run, { do: "remove", id: 2 }, "noBuilding");
    refused(run, { do: "remove", id: NaN }, "noBuilding");
    done(run, { do: "remove", id: 1 });
    refused(run, { do: "remove", id: 1 }, "noBuilding");
  });
});

describe("upgrade", () => {
  it("buys up to a goal, for its price", () => {
    const run = town(levelPrice("farm", 3, 10), ["farm", 3]);
    done(run, { do: "upgrade", ids: [1], to: 10 });
    expect(levels(run)).toEqual([10]);
    expect(run.gold).toBe(0);
  });

  it("buys with max what the gold allows", () => {
    for (const type of withLevels) {
      const gold = 12345.6;
      const run = town(gold, [type, 3]);
      done(run, { do: "upgrade", ids: [1], to: "max" });
      const bought = affordableLevels(type, 3, gold);
      expect(levels(run)).toEqual([3 + bought]);
      expect(run.gold).toBe(gold - levelPrice(type, 3, 3 + bought));
    }
  });

  it("lifts every listed building below a goal and no other", () => {
    const price = levelPrice("farm", 2, 10) + levelPrice("mill", 9, 10);
    const run = town(price, ["farm", 2], ["farm", 15], ["mill", 9], ["farm", 1]);
    done(run, { do: "upgrade", ids: [1, 2, 3], to: 10 });
    expect(levels(run)).toEqual([10, 15, 10, 1]);
    expect(run.gold).toBe(0);
  });

  it("buys a goal for all or not at all", () => {
    const price = levelPrice("farm", 2, 10) + levelPrice("farm", 5, 10);
    refused(town(price - 1, ["farm", 2], ["farm", 5]), { do: "upgrade", ids: [1, 2], to: 10 }, "tooExpensive");
  });

  it("counts an id once, however often it is listed", () => {
    const run = town(levelPrice("farm", 1, 4), ["farm", 1]);
    done(run, { do: "upgrade", ids: [1, 1, 1], to: 4 });
    expect(levels(run)).toEqual([4]);
    expect(run.gold).toBe(0);
  });

  it("cuts a fraction off the goal", () => {
    const run = town(1e6, ["farm", 1]);
    done(run, { do: "upgrade", ids: [1], to: 3.9 });
    expect(levels(run)).toEqual([3]);
    refused(run, { do: "upgrade", ids: [1], to: 3.9 }, "levelReached");
  });

  it("refuses ids without a building", () => {
    const run = town(1e6, ["farm", 1]);
    refused(run, { do: "upgrade", ids: [], to: "max" }, "noBuilding");
    refused(run, { do: "upgrade", ids: [], to: 5 }, "noBuilding");
    refused(run, { do: "upgrade", ids: [2], to: 5 }, "noBuilding");
    refused(run, { do: "upgrade", ids: [1, 2], to: "max" }, "noBuilding");
  });

  it("refuses a list with a building without levels", () => {
    const run = town(1e6, ["farm", 1], ["field", 1]);
    refused(run, { do: "upgrade", ids: [2], to: "max" }, "noLevels");
    refused(run, { do: "upgrade", ids: [1, 2], to: 5 }, "noLevels");
  });

  it("refuses a goal that is not above any level", () => {
    const run = town(1e6, ["farm", 5], ["farm", 8]);
    for (const to of [5, 1, 0, -3, -Infinity, NaN]) {
      refused(run, { do: "upgrade", ids: [1, 2], to }, "levelReached");
    }
    refused(run, { do: "upgrade", ids: [2], to: 8 }, "levelReached");
  });

  it("refuses what cannot be paid", () => {
    const run = town(levelPrice("farm", 5, 6) - 0.5, ["farm", 5], ["farm", 7]);
    refused(run, { do: "upgrade", ids: [1, 2], to: "max" }, "tooExpensive");
    refused(run, { do: "upgrade", ids: [1], to: 6 }, "tooExpensive");
    for (const to of [1e9, Number.MAX_VALUE, Infinity]) refused(run, { do: "upgrade", ids: [1], to }, "tooExpensive");
    run.gold = 0;
    refused(run, { do: "upgrade", ids: [1], to: "max" }, "tooExpensive");
  });

  /** Max, one level at a time: the lowest first, and among equally low ones the older first. */
  function slowly(run: Run): { levels: number[]; gold: number } {
    const to = levels(run);
    let gold = run.gold;
    for (;;) {
      const lowest = Math.min(...to);
      let all = true;
      run.buildings.forEach(({ type }, i) => {
        if (to[i] !== lowest) return;
        const price = levelPrice(type, lowest, lowest + 1);
        if (price > gold) all = false;
        else {
          gold -= price;
          to[i] = lowest + 1;
        }
      });
      if (!all) return { levels: to, gold };
    }
  }

  it("spends with max like buying one level at a time, the lowest first", () => {
    const roll = dice(3);
    for (let test = 0; test < 300; test += 1) {
      const buildings = Array.from({ length: 1 + Math.floor(roll() * 6) }, (): [BuildingType, number] => {
        const type = test % 2 ? "bakery" : withLevels[Math.floor(roll() * withLevels.length)]!;
        return [type, 1 + Math.floor(roll() * 25)];
      });
      const run = town(Math.floor(10 ** (roll() * 6)), ...buildings);
      const expected = slowly(run);
      const before = structuredClone(run);
      const result = act(island, run, { do: "upgrade", ids: run.buildings.map(building => building.id), to: "max" });
      if (expected.gold === before.gold) {
        expect(result).toEqual({ ok: false, why: "tooExpensive" });
        expect(run).toEqual(before);
      } else {
        expect(result).toEqual({ ok: true });
        expect({ levels: levels(run), gold: run.gold }).toEqual(expected);
      }
    }
  });

  it("spends an endless amount of gold on 100 buildings quickly", () => {
    const buildings = Array.from({ length: 100 }, (_, i): [BuildingType, number] => [withLevels[i % withLevels.length]!, 1 + (i % 7)]);
    const ids = buildings.map((_, i) => i + 1);
    let fastest = Infinity; // of some runs, so that a busy machine does not fail the test
    for (let test = 0; test < 5; test += 1) {
      const run = town(Number.MAX_VALUE, ...buildings);
      const start = performance.now();
      done(run, { do: "upgrade", ids, to: "max" });
      fastest = Math.min(fastest, performance.now() - start);
      expect(run.gold).toBeGreaterThanOrEqual(0);
      const lowest = Math.min(...levels(run));
      expect(lowest).toBeGreaterThan(1000);
      expect(Math.max(...levels(run)) - lowest).toBeLessThanOrEqual(1);
      // None of the lowest could have had one level more.
      const spent = run.buildings.reduce((sum, { type, level }, i) => sum + levelPrice(type, buildings[i]![1], level), 0);
      for (const [i, { type, level }] of run.buildings.entries()) {
        if (level !== lowest) continue;
        const from = buildings[i]![1];
        expect(spent - levelPrice(type, from, level) + levelPrice(type, from, level + 1)).toBeGreaterThan(Number.MAX_VALUE * (1 - 1e-12));
      }
    }
    expect(fastest).toBeLessThan(20);
  });
});

describe("claim", () => {
  it("adds the tile for the price of the next one beyond the start area", () => {
    const run = rich(landPrice(0) + landPrice(1));
    done(run, { do: "claim", hex: at(2, 0) });
    expect(run.land).toEqual([...island.start, at(2, 0)]);
    expect(run.gold).toBe(landPrice(1));
    done(run, { do: "claim", hex: at(3, 0) });
    expect(run.gold).toBe(0);
  });

  it("refuses every tile that cannot be claimed and too little gold", () => {
    const run = rich();
    refused(run, { do: "claim", hex: at(4, 1) }, "notBuildable");
    refused(run, { do: "claim", hex: at(0.5, 0) }, "notBuildable");
    refused(run, { do: "claim", hex: at(0, 0) }, "alreadyClaimed");
    refused(run, { do: "claim", hex: at(4, 3) }, "notNextToLand");
    run.gold = landPrice(0) - 0.5;
    refused(run, { do: "claim", hex: at(2, 0) }, "tooExpensive");
  });
});

describe("boost", () => {
  const producers = types.filter(type => BUILDINGS[type].makes);

  it("adds seconds to a producer, up to the longest speed-up", () => {
    for (const type of producers) {
      const run = town(0, [type, 1]);
      done(run, { do: "boost", id: 1, seconds: BOOST.secondsPerTap });
      done(run, { do: "boost", id: 1, seconds: 0.25 }); // holding sends small parts
      expect(run.buildings[0]!.boost).toBe(BOOST.secondsPerTap + 0.25);
      done(run, { do: "boost", id: 1, seconds: BOOST.longestSeconds });
      expect(run.buildings[0]!.boost).toBe(BOOST.longestSeconds);
      refused(run, { do: "boost", id: 1, seconds: BOOST.secondsPerTap }, "boostFull");
      expect(run.gold).toBe(0);
    }
  });

  it("never takes seconds away and never holds more than the longest speed-up", () => {
    const run = town(0, ["farm", 1]);
    run.buildings[0]!.boost = 3;
    for (const seconds of [0, -5, -Infinity, NaN]) {
      act(island, run, { do: "boost", id: 1, seconds });
      expect(run.buildings[0]!.boost, `${seconds}`).toBe(3);
    }
    done(run, { do: "boost", id: 1, seconds: Infinity });
    expect(run.buildings[0]!.boost).toBe(BOOST.longestSeconds);
  });

  it("refuses an unknown id and a building that makes nothing", () => {
    refused(town(0, ["farm", 1]), { do: "boost", id: 2, seconds: 1 }, "noBuilding");
    for (const type of types.filter(type => !producers.includes(type))) {
      refused(town(0, [type, 1]), { do: "boost", id: 1, seconds: 1 }, "cannotBoost");
    }
  });
});

/** A disc of random ground with a clear start area in the middle. */
function randomIsland(roll: () => number): Island {
  const signs = "....^^^T~";
  const middle = at(0, 0);
  const start = tilesWithin(middle, 1);
  const inStart = new Set(start.map(hexKey));
  const tiles = new Map<string, Tile>();
  for (const hex of tilesWithin(middle, 4)) {
    let sign = signs[Math.floor(roll() * signs.length)]!;
    if (inStart.has(hexKey(hex))) sign = hex.q === 1 ? "^" : ".";
    tiles.set(hexKey(hex), { hex, ...SIGNS[sign]! });
  }
  return { world: "test", seed: 1, tiles, start };
}

/** Any action, sensible or not. */
function randomAction(run: Run, roll: () => number): Action {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
  const hex = () => (roll() < 0.6 ? pick(run.land) : at(Math.floor(roll() * 11) - 5, Math.floor(roll() * 11) - 5));
  const id = () => (run.buildings.length && roll() < 0.9 ? pick(run.buildings).id : Math.floor(roll() * 50) - 5);
  switch (pick(["build", "build", "build", "move", "remove", "upgrade", "claim", "boost"] as const)) {
    case "build":
      return { do: "build", type: pick(types), hex: hex() };
    case "move":
      return { do: "move", id: id(), hex: hex() };
    case "remove":
      return { do: "remove", id: id() };
    case "upgrade": {
      const type = pick(withLevels);
      const ids = roll() < 0.5 ? run.buildings.filter(building => building.type === type).map(building => building.id) : [id(), id()];
      return { do: "upgrade", ids: roll() < 0.3 ? [id()] : ids, to: roll() < 0.4 ? "max" : Math.floor(roll() * 40) };
    }
    case "claim":
      return { do: "claim", hex: hex() };
    case "boost":
      return { do: "boost", id: id(), seconds: roll() * 20 };
  }
}

/** Written once more on purpose, apart from `placement.ts`. */
function standsRight(on: Island, run: Run, building: Building): boolean {
  const tile = on.tiles.get(hexKey(building.hex))!;
  if (tile.height === 0 || tile.cover !== "none") return false;
  if (!run.land.some(hex => hexKey(hex) === hexKey(building.hex))) return false;
  const { rule } = BUILDINGS[building.type];
  if (!rule) return true;
  if ("on" in rule) return tile.height === (rule.on === "plain" ? 1 : 2);
  const around = new Set(neighbors(building.hex).map(hexKey));
  return run.buildings.some(other => other.type === rule.touches && around.has(hexKey(other.hex)));
}

/** With no gold left there is still a house, which pays tax, or the free one can be built, if need be after a removal. */
function canGoOn(on: Island, run: Run): boolean {
  const poor = { ...structuredClone(run), gold: 0 };
  if (poor.buildings.some(building => building.type === "house")) return true;
  const house = (hex: Hex) => act(on, poor, { do: "build", type: "house", hex }).ok;
  if (poor.land.some(house)) return true;
  const { id, hex } = poor.buildings[0]!;
  return act(on, poor, { do: "remove", id }).ok && house(hex);
}

describe("any order of actions", () => {
  it("keeps 10,000 random actions within the rules", () => {
    const roll = dice(4);
    for (let game = 0; game < 20; game += 1) {
      const on = randomIsland(roll);
      const run = newRun(on);
      for (let step = 0; step < 500; step += 1) {
        if (roll() < 0.05) run.gold += Math.floor(roll() * 2000); // income
        const action = randomAction(run, roll);
        const before = JSON.stringify(run);
        const result = act(on, run, action);
        const where = () => `game ${game} step ${step} ${JSON.stringify(action)}`;
        if (!result.ok) expect(JSON.stringify(run), where()).toBe(before);
        expect(Number.isFinite(run.gold) && run.gold >= 0, where()).toBe(true);
        expect(new Set(run.buildings.map(building => hexKey(building.hex))).size, where()).toBe(run.buildings.length);
        expect(new Set(run.buildings.map(building => building.id)).size, where()).toBe(run.buildings.length);
        if (result.ok && (action.do === "build" || action.do === "move")) {
          const placed = run.buildings.find(building => (action.do === "build" ? building.id === run.nextId - 1 : building.id === action.id))!;
          expect(standsRight(on, run, placed), where()).toBe(true);
        }
        if (step % 10 === 0) expect(canGoOn(on, run), where()).toBe(true);
      }
    }
  });

  it("never makes a profit by building, upgrading, moving and removing", () => {
    const roll = dice(5);
    const start = 1e6;
    /** The gold after taking everything down again. */
    const soldOut = (run: Run) => {
      const copy = structuredClone(run);
      for (const { id } of run.buildings) act(island, copy, { do: "remove", id });
      return copy.gold;
    };
    for (let game = 0; game < 50; game += 1) {
      const run = rich(start);
      run.land = [...island.tiles.values()].map(tile => tile.hex);
      for (let step = 0; step < 100; step += 1) {
        const action = randomAction(run, roll);
        if (action.do === "claim") continue; // land is never paid back
        act(island, run, action);
        expect(run.gold).toBeLessThanOrEqual(start);
        expect(soldOut(run)).toBeLessThanOrEqual(start);
      }
    }
  });

  // Gold comes in only as tax from residents, and even unfed ones pay it. So a town without gold goes on
  // as soon as it has a house. The first one costs nothing and may stand on any claimed tile, and a tile
  // can always be freed, because removing costs nothing and is never refused.
  it("lets a full town without a house and without gold get going again", () => {
    expect(RESIDENTS.baseTax).toBeGreaterThan(0);
    expect(BUILDINGS.house.residents).toBeGreaterThan(0);
    expect(FREE_HOUSES).toBeGreaterThan(0);
    expect(BUILDINGS.house.rule).toBeUndefined();

    const run = rich();
    for (const hex of run.land) {
      const type = (["farm", "mill", "field", "bakery"] as const).find(type => act(island, run, { do: "build", type, hex }).ok);
      expect(type).toBeDefined();
    }
    run.gold = 0;
    for (const hex of run.land) refused(run, { do: "build", type: "house", hex }, "occupied");
    for (const { id, hex } of run.buildings) {
      const copy = structuredClone(run);
      done(copy, { do: "remove", id });
      copy.gold = 0;
      done(copy, { do: "build", type: "house", hex });
    }
  });
});
