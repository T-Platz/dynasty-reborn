import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { GOODS, type Good } from "../data/goods";
import { BOOST, RANGES, RESIDENTS, YARD_SECONDS } from "../data/rules";
import { tilesWithin, type Hex } from "../grid/hex";
import { effect } from "./levels";
import { newFlows, prepare, tick, type Flows } from "./tick";
import type { Building, Run } from "./types";

const TYPES = Object.keys(BUILDINGS) as BuildingType[];
const HIGH = 50; // a level that leaves every building of level 1 far behind

/** A building on the line q, with what differs from a new one. Its id is its place in the list, from 1. */
type Place = [type: BuildingType, q: number, more?: Partial<Building>];

function town(places: Place[], store: Partial<Record<Good, number>> = {}): Run {
  return {
    world: "test",
    seed: 1,
    seconds: 0,
    gold: 0,
    store: { wheat: 0, flour: 0, bread: 0, ...store },
    land: [],
    buildings: places.map(([type, q, more], i) => ({ id: i + 1, type, hex: { q, r: 0 }, level: 1, yard: 0, boost: 0, ...more })),
    nextId: places.length + 1,
  };
}

/** Plays some seconds and returns what happened in the last one. */
function play(run: Run, seconds = 1): Flows {
  const ready = prepare(run, {});
  const flows = newFlows();
  for (let i = 0; i < seconds; i++) tick(run, ready, flows);
  return flows;
}

/** Goods per second of a building without fields. */
const pace = (type: BuildingType, level = 1) => (BUILDINGS[type].makes!.perMinute / 60) * effect(level);
const yardLimit = (type: BuildingType, level = 1) => pace(type, level) * YARD_SECONDS;
const power = (level = 1) => (BUILDINGS.storehouse.collects!.perMinute / 60) * effect(level);
const room = (level = 1) => BUILDINGS.storehouse.collects!.room * effect(level);
const people = (level = 1) => BUILDINGS.house.residents! * effect(level);
const WHEAT_PER_FLOUR = BUILDINGS.mill.makes!.from!.amount;

describe("producers", () => {
  it("fetch from the yards of neighbors first and leave the store alone", () => {
    const run = town([["mill", 0], ["farm", -RANGES.supply, { yard: yardLimit("farm", HIGH), level: HIGH }], ["storehouse", RANGES.storehouse]], { wheat: 5 });
    const need = pace("mill") * WHEAT_PER_FLOUR;
    const flow = play(run).producers.get(1)!;
    expect(flow.got).toBeCloseTo(need, 9);
    expect(flow.made).toBeCloseTo(pace("mill"), 9);
    expect(run.buildings[1]!.yard).toBeCloseTo(yardLimit("farm", HIGH) - need, 9);
    expect(run.store.wheat).toBe(5);
  });

  it("take from the store what the neighbors lack", () => {
    const stock = room() / 2;
    const run = town([["mill", 0], ["farm", -RANGES.supply, { yard: 0.01 }], ["storehouse", RANGES.storehouse]], { wheat: stock });
    run.buildings[0]!.level = 10;
    const need = pace("mill", 10) * WHEAT_PER_FLOUR;
    const fromFarm = 0.01 + pace("farm");
    expect(need).toBeGreaterThan(fromFarm);
    expect(play(run).producers.get(1)!.made).toBeCloseTo(pace("mill", 10), 9);
    expect(run.buildings[1]!.yard).toBeCloseTo(0, 9);
    expect(run.store.wheat).toBeCloseTo(stock - (need - fromFarm), 9);
  });

  it("share a store that has too little, in step with what they need", () => {
    const run = town([["mill", -1], ["mill", 1, { level: 10 }], ["storehouse", 0]]);
    const need = (pace("mill") + pace("mill", 10)) * WHEAT_PER_FLOUR;
    run.store.wheat = need / 4;
    const { producers } = play(run);
    expect(producers.get(1)!.made).toBeCloseTo(pace("mill") / 4, 9);
    expect(producers.get(2)!.made).toBeCloseTo(pace("mill", 10) / 4, 9);
    expect(run.store.wheat).toBe(0);
  });

  it("cannot use the store without a storehouse in range", () => {
    const run = town([["mill", 0], ["storehouse", RANGES.storehouse + 1], ["farm", -RANGES.supply - 1]], { wheat: 5 });
    const { producers } = play(run, 10);
    expect(producers.get(1)).toMatchObject({ made: 0, got: 0 });
    expect(producers.get(1)!.wanted).toBeCloseTo(pace("mill") * WHEAT_PER_FLOUR, 9);
    expect(run.store).toEqual({ wheat: 5, flour: 0, bread: 0 });
    expect(run.buildings[2]!.yard).toBeCloseTo(10 * pace("farm"), 9);
  });

  it("stop when their yard is full", () => {
    const run = town([["farm", 0]]);
    expect(play(run, YARD_SECONDS - 1).producers.get(1)!.made).toBeCloseTo(pace("farm"), 9);
    const flow = play(run, 2).producers.get(1)!;
    expect(run.buildings[0]!.yard).toBeCloseTo(yardLimit("farm"), 9);
    expect(flow.could).toBeCloseTo(pace("farm"), 9);
    expect(flow.fits).toBeCloseTo(0, 9);
    expect(flow.made).toBeCloseTo(0, 9);
  });

  it("take no ingredient for goods that do not fit into their yard", () => {
    const yard = yardLimit("mill") - pace("mill") / 2;
    const run = town([["mill", 0, { yard }], ["farm", 1, { yard: 1, level: HIGH }]]);
    const flow = play(run).producers.get(1)!;
    expect(flow.wanted).toBeCloseTo((pace("mill") / 2) * WHEAT_PER_FLOUR, 9);
    expect(flow.got).toBeCloseTo(flow.wanted, 9);
    expect(run.buildings[0]!.yard).toBeCloseTo(yardLimit("mill"), 9);
  });

  it("pass goods through the whole chain within one second", () => {
    const run = town([["farm", 0, { level: HIGH }], ["mill", 1], ["bakery", 2]]);
    const { goods } = play(run);
    for (const good of GOODS) expect(goods[good].made, good).toBeGreaterThan(0);
  });

  it("make more with every field that touches them, and have a larger yard for it", () => {
    const { makes, perField } = BUILDINGS.farm;
    const run = town([["farm", 0], ["field", -1], ["field", 1]]);
    const perSecond = (makes!.perMinute + 2 * perField!) / 60;
    expect(play(run).producers.get(1)!.made).toBeCloseTo(perSecond, 9);
    expect(prepare(run, {}).producers[0]!.yardLimit).toBeCloseTo(perSecond * YARD_SECONDS, 9);
  });

  it("keep exact books when a tiny farm feeds a giant mill", () => {
    const { goods, producers } = play(town([["farm", 0], ["mill", 1, { level: 2000 }]]));
    expect(goods.wheat.used / pace("farm")).toBeCloseTo(1, 12);
    expect((producers.get(2)!.made * WHEAT_PER_FLOUR) / pace("farm")).toBeCloseTo(1, 12);
  });

  it("are faster while tapped, with a yard of the same size", () => {
    const run = town([["farm", 0, { boost: 1.5 }], ["storehouse", 1, { boost: 2, level: HIGH }]]);
    const ready = prepare(run, {});
    const flows = newFlows();
    const made = [1, 2, 3].map(() => {
      tick(run, ready, flows);
      return flows.producers.get(1)!.made / pace("farm");
    });
    expect(made[0]).toBeCloseTo(BOOST.factor, 9);
    expect(made[1]).toBeCloseTo(BOOST.factor, 9);
    expect(made[2]).toBeCloseTo(1, 9);
    expect(run.buildings[0]!.boost).toBe(0); // the started second counts in full
    expect(flows.storehouses.get(2)!.could).toBeCloseTo(power(HIGH), 9); // a storehouse cannot be sped up

    const alone = town([["farm", 0, { boost: YARD_SECONDS }]]);
    play(alone, YARD_SECONDS);
    expect(alone.buildings[0]!.yard).toBeCloseTo(yardLimit("farm"), 9);
  });
});

describe("storehouses", () => {
  it("collect all that waits in range if they can", () => {
    const run = town([["farm", 0], ["bakery", 1, { yard: 0.1 }], ["storehouse", RANGES.storehouse, { level: HIGH }]]);
    const flows = play(run);
    expect(run.buildings.map(({ yard }) => yard)).toEqual([0, 0, 0]);
    expect(run.store.wheat).toBeCloseTo(pace("farm"), 9);
    expect(run.store.bread).toBeCloseTo(0.1, 9);
    expect(flows.storehouses.get(3)!.collected).toBeCloseTo(pace("farm") + 0.1, 9);
  });

  it("slow all their producers equally when there is too much to collect", () => {
    const run = town([["farm", -1, { level: 10 }], ["farm", 1, { level: HIGH }], ["farm", 2, { level: 25 }], ["storehouse", 0]]);
    const flows = play(run, 2 * YARD_SECONDS);
    const all = pace("farm", 10) + pace("farm", HIGH) + pace("farm", 25);
    expect(all).toBeGreaterThan(power());
    for (const id of [1, 2, 3]) {
      const { could, fits, made, notCollected, noRoom } = flows.producers.get(id)!;
      expect(made / could).toBeCloseTo(power() / all, 6);
      expect(fits).toBeCloseTo(made, 9);
      expect(notCollected).toBeGreaterThan(1);
      expect(noRoom).toBe(0);
    }
    expect(flows.storehouses.get(4)!.collected).toBeCloseTo(power(), 9);
  });

  it("help each other: goods go to the one with power to spare", () => {
    // The first farm reaches both storehouses, the second only the left one, which is too weak for two.
    const places: Place[] = [["farm", 1], ["farm", -3], ["storehouse", -2], ["storehouse", 3, { level: HIGH }]];
    const run = town(places);
    for (const at of [0, 1]) run.buildings[at]!.yard = power();
    const yard = power() + pace("farm");
    const flows = play(run);
    // Of the first yard, the left storehouse offers to take half its power and the right one everything.
    const leftTakes = (yard * (power() / 2)) / (power() / 2 + yard);
    expect(run.buildings[0]!.yard).toBeCloseTo(0, 9);
    expect(run.buildings[1]!.yard).toBeCloseTo(yard - (power() - leftTakes), 9);
    expect(flows.storehouses.get(3)!.collected).toBeCloseTo(power(), 9);
    expect(flows.storehouses.get(4)!.collected).toBeCloseTo(yard - leftTakes, 9);
  });

  it("take the same part of every yard when the store is nearly full", () => {
    const run = town(
      [["farm", -1, { yard: 2 }], ["farm", 1, { yard: 5 }], ["bakery", 2, { yard: 3 }], ["storehouse", 0, { level: HIGH }]],
      { wheat: room(HIGH) - 1 },
    );
    const flows = play(run);
    const waiting = 7 + 2 * pace("farm");
    expect(run.store.wheat).toBeCloseTo(room(HIGH), 9);
    expect(run.buildings[0]!.yard).toBeCloseTo((2 + pace("farm")) * (1 - 1 / waiting), 9);
    expect(run.buildings[1]!.yard).toBeCloseTo((5 + pace("farm")) * (1 - 1 / waiting), 9);
    expect(run.store.bread).toBeCloseTo(3, 9); // every good has its own limit
    expect(flows.producers.get(1)!.noRoom).toBeCloseTo(run.buildings[0]!.yard, 9);
    expect(flows.producers.get(1)!.notCollected).toBe(0);
    expect(flows.producers.get(3)!.noRoom).toBe(0);
  });

  it("are blamed when goods stay behind although the store has room for them", () => {
    const wheat = room() * 0.6;
    const run = town([["farm", 1, { yard: yardLimit("farm") }], ["storehouse", 0]], { wheat });
    expect(yardLimit("farm")).toBeLessThan(room() - wheat);
    const { noRoom, notCollected } = play(run).producers.get(1)!;
    expect({ noRoom, notCollected }).toEqual({ noRoom: 0, notCollected: run.buildings[0]!.yard });
    expect(notCollected).toBeGreaterThan(0);
  });

  it("are not blamed when the store is almost full and more power would change nothing", () => {
    // Bread settles just below its limit, because wheat that is used up at once takes most of the power.
    const settled = (level: number) => {
      const run = town([["storehouse", 0, { level }], ["bakery", 1], ["farm", -1], ["farm", -2], ["farm", 2], ["house", 5], ["marketplace", 6]]);
      const ready = prepare(run, {});
      const flows = newFlows();
      run.store.bread = ready.limits.bread;
      for (let i = 0; i < 3600; i++) {
        run.store.flour = ready.limits.flour / 3;
        run.store.wheat = 0;
        tick(run, ready, flows);
      }
      expect(flows.breadShare).toBe(1);
      return { ...flows.producers.get(2)!, missing: ready.limits.bread - run.store.bread, yard: run.buildings[1]!.yard };
    };
    const weak = settled(1);
    const strong = settled(4);
    expect(weak.missing).toBeGreaterThan(1);
    expect(weak.fits).toBeLessThan(weak.could);
    expect(strong.made).toBeCloseTo(weak.made, 6);
    for (const { noRoom, notCollected, yard } of [weak, strong]) expect({ noRoom, notCollected }).toEqual({ noRoom: yard, notCollected: 0 });
  });

  it("add their room to the limit of every good", () => {
    const ready = prepare(town([["storehouse", 0], ["storehouse", 9, { level: 10 }]]), {});
    for (const good of GOODS) expect(ready.limits[good]).toBeCloseTo(room() + room(10), 9);
  });
});

describe("residents", () => {
  const need = (level: number) => (people(level) * RESIDENTS.breadNeed) / 60;
  const gold = (residents: number, fedShare: number) => (residents * (RESIDENTS.baseTax + fedShare * RESIDENTS.breadTax)) / 60;

  it("eat bread from the store and pay for it", () => {
    const run = town([["house", 0], ["marketplace", RANGES.marketplace]], { bread: 10 });
    const flows = play(run);
    expect(run.store.bread).toBeCloseTo(10 - need(1), 9);
    expect(run.gold).toBeCloseTo(gold(people(), 1), 9);
    expect(flows.gold).toBeCloseTo(run.gold, 9);
    expect(flows.breadShare).toBe(1);
  });

  it("all get the same share when there is too little bread", () => {
    const run = town([["house", -1], ["house", 1, { level: 10 }], ["marketplace", 0]], { bread: (need(1) + need(10)) * 0.4 });
    const flows = play(run);
    expect(flows.breadShare).toBeCloseTo(0.4, 9);
    expect(run.store.bread).toBe(0);
    expect(run.gold).toBeCloseTo(gold(people(1) + people(10), 0.4), 9);
  });

  it("eat before new bread is collected", () => {
    const run = town([["house", 0], ["marketplace", 1], ["bakery", 2, { yard: 1 }], ["storehouse", 3, { level: HIGH }]]);
    expect(play(run).breadShare).toBe(0);
    expect(run.store.bread).toBeCloseTo(1, 9);
  });

  it("without a marketplace eat nothing but pay the base tax", () => {
    const run = town([["house", 0], ["marketplace", RANGES.marketplace + 1]], { bread: 10 });
    play(run);
    expect(run.store.bread).toBe(10);
    expect(run.gold).toBeCloseTo(gold(people(), 0), 9);
  });
});

describe("a limit that shrank", () => {
  it("leaves the stock alone until it is used, and adds nothing meanwhile", () => {
    const stock = room() + 1;
    const run = town([["bakery", 0, { yard: 1 }], ["storehouse", 1], ["house", 9, { level: HIGH }], ["marketplace", 10]], { bread: stock });
    const eaten = (people(HIGH) * RESIDENTS.breadNeed) / 60;
    for (let bread = stock - eaten; bread > room(); bread -= eaten) {
      play(run);
      expect(run.store.bread).toBeCloseTo(bread, 9);
      expect(run.buildings[0]!.yard).toBe(1);
    }
    play(run);
    expect(run.store.bread).toBeLessThanOrEqual(room());
    expect(run.buildings[0]!.yard).toBeLessThan(1);
  });

  it("leaves a yard alone until it is used", () => {
    const yard = yardLimit("farm") + 1;
    const run = town([["farm", 0, { yard }]]);
    play(run, 5);
    expect(run.buildings[0]!.yard).toBe(yard);
  });

  it("keeps the goods even when no storehouse is left", () => {
    const run = town([["farm", 0]], { wheat: 7 });
    play(run, 5);
    expect(run.store.wheat).toBe(7);
  });
});

describe("ready and flows", () => {
  it("follow a town that changes", () => {
    const run = town([["farm", 0], ["storehouse", 1], ["mill", 2]]);
    const flows = newFlows();
    tick(run, prepare(run, {}), flows);
    run.buildings.splice(1, 1);
    run.buildings.unshift({ id: 4, type: "bakery", hex: { q: 5, r: 0 }, level: 1, yard: 0, boost: 0 });
    tick(run, prepare(run, {}), flows);
    expect([...flows.producers.keys()].sort()).toEqual([1, 3, 4]);
    expect(flows.storehouses.size).toBe(0);
    expect(flows.producers.get(1)!.made).toBeCloseTo(pace("farm"), 9);
  });

  it("fit a copy of the run", () => {
    const { run } = randomTown(3);
    const copy = structuredClone(run);
    const ready = prepare(run, {});
    const flows = newFlows();
    for (let i = 0; i < 100; i++) tick(run, ready, flows);
    for (let i = 0; i < 100; i++) tick(copy, ready, flows);
    expect(copy).toEqual(run);
  });

  it("count the seconds and survive a town without buildings", () => {
    const run = town([]);
    const flows = play(run, 3);
    expect(run).toEqual({ ...town([]), seconds: 3 });
    expect(flows.breadShare).toBe(1);
  });
});

/** The same numbers in every test run. */
function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Any mix of buildings, levels and speed-ups. Many stocks and yards start above their limit. */
function randomTown(seed: number, count?: number) {
  const roll = dice(seed);
  const tiles: Hex[] = tilesWithin({ q: 0, r: 0 }, 5).sort(() => roll() - 0.5);
  const size = count ?? 1 + Math.floor(roll() * 50);
  const highest = [1, 20, 120, 1500][seed % 4]!;
  const run = town([]);
  run.buildings = tiles.slice(0, size).map((hex, i) => ({
    id: i + 1,
    type: TYPES[Math.floor(roll() * TYPES.length)]!,
    hex,
    level: 1 + Math.floor(roll() * highest),
    yard: 0,
    boost: roll() < 0.3 ? roll() * 600 : 0,
  }));
  const ready = prepare(run, {});
  for (const { at, yardLimit } of ready.producers) run.buildings[at]!.yard = roll() < 0.5 ? yardLimit * roll() * 2 : 0;
  for (const good of GOODS) run.store[good] = roll() < 0.5 ? ready.limits[good] * roll() * 2 : 0;
  return { run, ready, roll };
}

describe("random towns", () => {
  it("lose and invent nothing, and keep every stock and yard within its limits", () => {
    const wrong: string[] = [];
    for (let seed = 0; seed < 200 && wrong.length === 0; seed++) {
      const { run, ready } = randomTown(seed);
      const flows = newFlows();
      const there = (good: Good) =>
        ready.producers.reduce((all, one) => all + (one.good === good ? run.buildings[one.at]!.yard : 0), run.store[good]);
      const before = GOODS.map(there);
      const made = GOODS.map(() => 0);
      const used = GOODS.map(() => 0);
      const highest = GOODS.map(good => Math.max(ready.limits[good], run.store[good]));
      const highestYard = ready.producers.map(({ at, yardLimit }) => Math.max(yardLimit, run.buildings[at]!.yard));
      for (let second = 1; second <= 3600; second++) {
        tick(run, ready, flows);
        GOODS.forEach((good, g) => {
          made[g]! += flows.goods[good].made;
          used[g]! += flows.goods[good].used;
          const stock = run.store[good];
          // Above its limit a stock can only fall.
          if (!(stock >= 0 && stock <= highest[g]!)) wrong.push(`${good} at ${stock} in town ${seed}, second ${second}`);
          highest[g] = Math.max(ready.limits[good], stock);
        });
        ready.producers.forEach(({ at, yardLimit }, i) => {
          const { yard } = run.buildings[at]!;
          if (!(yard >= 0 && yard <= highestYard[i]!)) wrong.push(`yard ${at} at ${yard} in town ${seed}, second ${second}`);
          highestYard[i] = Math.max(yardLimit, yard);
        });
      }
      GOODS.forEach((good, g) => {
        const off = made[g]! - used[g]! - (there(good) - before[g]!);
        if (!(Math.abs(off) <= 1e-9 * Math.max(1, made[g]!, used[g]!, before[g]!))) wrong.push(`${good} is off by ${off} in town ${seed}`);
      });
    }
    expect(wrong).toEqual([]);
  });

  it("do not depend on the order of the buildings", () => {
    for (let seed = 0; seed < 40; seed++) {
      const { run, roll } = randomTown(seed);
      const mixed = structuredClone(run);
      mixed.buildings.sort(() => roll() - 0.5);
      play(run, 200);
      play(mixed, 200);
      const close = (a: number, b: number) => expect(Math.abs(a - b), `town ${seed}`).toBeLessThanOrEqual(1e-6 * Math.max(1, a));
      close(run.gold, mixed.gold);
      for (const good of GOODS) close(run.store[good], mixed.store[good]);
      for (const { id, yard } of run.buildings) close(yard, mixed.buildings.find(other => other.id === id)!.yard);
    }
  });

  it("are fast: 10,000 seconds with 50 buildings", () => {
    const times = [1, 2, 3].map(seed => {
      const { run, ready } = randomTown(seed, 50);
      const flows = newFlows();
      const start = performance.now();
      for (let i = 0; i < 10_000; i++) tick(run, ready, flows);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(200);
  });
});
