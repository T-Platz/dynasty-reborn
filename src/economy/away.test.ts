import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { GOODS, type Good } from "../data/goods";
import { STORE_FULL_FROM } from "../data/rules";
import { tilesWithin } from "../grid/hex";
import { advance, STORE_EMPTY_BELOW } from "./away";
import { fromText, toText, VERSION } from "./save";
import { newFlows, prepare, tick } from "./tick";
import type { AwayReport, Building, Run } from "./types";

const HOUR = 3600;
const YEAR = 365 * 24 * HOUR;
/** Most that gold may be off, and stocks as a share of their limit. */
const CLOSE = 1e-3;

const TYPES = Object.keys(BUILDINGS) as BuildingType[];

type Place = [type: BuildingType, q: number, more?: Partial<Building>];

/** Buildings on the line q. */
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

/** The same numbers in every test run. */
function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Any mix of buildings, close together. In every second town speed-ups are running and some stocks and yards are above their limit.
 * One town in four is very uneven, with levels from 1 to 1,500.
 */
function randomTown(seed: number, fewest = 1, most = 60): Run {
  const roll = dice(seed * 7919 + 11);
  const count = fewest + Math.floor(roll() * (most + 1 - fewest));
  let radius = 1;
  while (3 * radius * (radius + 1) + 1 < count * 1.2) radius++;
  const tiles = tilesWithin({ q: 0, r: 0 }, radius)
    .map(hex => ({ hex, at: roll() }))
    .sort((a, b) => a.at - b.at);
  const highest = [1, 20, 150, 1500][Math.floor(seed / 2) % 4]!;
  const run = town([]);
  run.land = tiles.map(({ hex }) => hex);
  run.nextId = count + 1;
  run.buildings = tiles.slice(0, count).map(({ hex }, i) => {
    const type = TYPES[Math.floor(roll() * TYPES.length)]!;
    return { id: i + 1, type, hex, level: BUILDINGS[type].levels ? 1 + Math.floor(roll() * highest) : 1, yard: 0, boost: 0 };
  });
  if (seed % 2 === 0) return run;
  const ready = prepare(run, {});
  for (const good of GOODS) run.store[good] = roll() < 0.6 ? ready.limits[good] * roll() * 2 : 0;
  for (const { at, yardLimit } of ready.producers) {
    run.buildings[at]!.yard = roll() < 0.5 ? yardLimit * roll() * 2 : 0;
    run.buildings[at]!.boost = roll() < 0.5 ? roll() * 600 : 0;
  }
  return run;
}

/** Nearly full and nearly empty, as the report counts it. */
function fill(run: Run, good: Good, limit: number): "full" | "empty" | null {
  if (run.store[good] > limit * STORE_FULL_FROM) return "full";
  return run.store[good] <= limit * STORE_EMPTY_BELOW ? "empty" : null;
}

/** The truth: every second played. */
function played(run: Run, seconds: number): AwayReport {
  const ready = prepare(run, {});
  const flows = newFlows();
  const report: AwayReport = { seconds, gold: 0, made: { wheat: 0, flour: 0, bread: 0 }, first: null };
  const atStart = GOODS.map(good => fill(run, good, ready.limits[good]));
  for (let i = 0; i < seconds; i++) {
    tick(run, ready, flows);
    report.gold += flows.gold;
    GOODS.forEach((good, g) => {
      report.made[good] += flows.goods[good].made;
      const became = fill(run, good, ready.limits[good]);
      if (became && became !== atStart[g]) report.first ??= { good, became };
    });
  }
  return report;
}

/** The larger of: gold as a share of all gold, each stock as a share of its limit. */
function difference(run: Run, truth: Run): number {
  const { limits } = prepare(truth, {});
  const gold = Math.abs(run.gold - truth.gold) / (truth.gold || 1);
  return Math.max(gold, ...GOODS.map(good => Math.abs(run.store[good] - truth.store[good]) / (limits[good] || 1)));
}

/** Both ways, and compares them. Returns the town afterwards and the report. */
function compare(run: Run, seconds: number): { run: Run; report: AwayReport } {
  const truth = structuredClone(run);
  const expected = played(truth, seconds);
  const report = advance(run, {}, seconds);
  expect(difference(run, truth)).toBeLessThan(CLOSE);
  expect(report.first).toEqual(expected.first);
  return { run, report };
}

describe("nothing happens", () => {
  it("in no time, in negative time and when the clock is broken", () => {
    for (const seconds of [0, -1, -YEAR, NaN, Infinity, -Infinity]) {
      const run = randomTown(1);
      const before = structuredClone(run);
      expect(advance(run, {}, seconds)).toEqual({ seconds: 0, gold: 0, made: { wheat: 0, flour: 0, bread: 0 }, first: null });
      expect(run).toEqual(before);
    }
  });

  it("in a town without buildings", () => {
    const run = town([]);
    expect(advance(run, {}, YEAR)).toEqual({ seconds: YEAR, gold: 0, made: { wheat: 0, flour: 0, bread: 0 }, first: null });
    expect(run).toEqual({ ...town([]), seconds: YEAR });
  });
});

describe("fractions of a second", () => {
  it("add up over many short absences", () => {
    const run = randomTown(3);
    const truth = structuredClone(run);
    for (let i = 0; i < 1000; i++) advance(run, {}, 0.25);
    played(truth, 250);
    expect(run).toEqual(truth);
  });

  it("wait in the seconds of the run and change nothing else", () => {
    const run = randomTown(3);
    const before = structuredClone(run);
    expect(advance(run, {}, 0.75).seconds).toBe(0.75);
    expect(run).toEqual({ ...before, seconds: 0.75 });
  });
});

describe("turning points", () => {
  const room = BUILDINGS.storehouse.collects!.room;
  const eaters: Place[] = [["house", 20, { level: 10 }], ["marketplace", 21]];

  it("a store that runs full", () => {
    const { run, report } = compare(town([["farm", 0], ["storehouse", 1]]), 8 * HOUR);
    expect(run.store.wheat).toBeCloseTo(room, 6);
    expect(report.first).toEqual({ good: "wheat", became: "full" });
  });

  it("a store that runs empty", () => {
    const { run, report } = compare(town([["storehouse", 0], ...eaters], { bread: room / 2 }), 8 * HOUR);
    expect(run.store.bread).toBe(0);
    expect(report.first).toEqual({ good: "bread", became: "empty" });
  });

  it("a stock that falls back below its limit", () => {
    const makers: Place[] = [["bakery", 1], ["storehouse", 0], ["house", 20, { level: 3 }], ["marketplace", 21]];
    const { run } = compare(town(makers, { bread: room * 3, flour: room * 3 }), 8 * HOUR);
    expect(run.store.flour).toBeLessThan(room);
  });

  it("a yard that runs full far from any storehouse, or is used up", () => {
    const farm: Partial<Building> = { level: 30, yard: 1e6 };
    const { run } = compare(town([["farm", 0, farm], ["mill", 1], ["farm", 10]]), 8 * HOUR);
    expect(run.buildings[0]!.yard).toBeLessThan(1e6);
    expect(run.buildings[2]!.yard).toBeCloseTo(prepare(run, {}).producers[2]!.yardLimit, 6);
  });

  it("the end of a speed-up", () => {
    const { run } = compare(town([["farm", 0, { boost: 2 * HOUR + 7.5 }], ["storehouse", 1, { level: 200 }]]), 4 * HOUR);
    expect(run.buildings[0]!.boost).toBe(0);
    advance(run, {}, HOUR);
    expect(run.buildings[0]!.boost).toBe(0);
  });
});

describe("the report", () => {
  it("does not name a good that was full or empty from the start", () => {
    const limit = BUILDINGS.storehouse.collects!.room;
    const { report } = compare(town([["farm", 0], ["storehouse", 1]], { wheat: limit }), HOUR);
    expect(report.first).toBeNull();
  });

  it("names the first of two goods that become full during the same jump", () => {
    /** Both goods become full after so many minutes, and have a good while to go until nothing more fits. */
    const firstOf = (minutes: { wheat: number; bread: number }) => {
      const run = town([["farm", -1], ["storehouse", 0, { level: 10 }], ["bakery", 1]]);
      const limit = prepare(run, {}).limits.wheat;
      const before = (type: BuildingType, time: number) => limit * STORE_FULL_FROM - BUILDINGS[type].makes!.perMinute * time;
      run.store = { wheat: before("farm", minutes.wheat), flour: limit / 2, bread: before("bakery", minutes.bread) };
      return compare(run, 15 * 60).report.first?.good;
    };
    expect(firstOf({ wheat: 9, bread: 6 })).toBe("bread");
    expect(firstOf({ wheat: 6, bread: 9 })).toBe("wheat");
  });
});

describe("random towns", () => {
  it("end up as if every second of 8 hours had been played, also when away twice for 4 hours", { timeout: 30_000 }, () => {
    for (let seed = 0; seed < 50; seed++) {
      const truth = randomTown(seed, 1, 25);
      const once = structuredClone(truth);
      const twice = structuredClone(truth);
      const expected = played(truth, 8 * HOUR);
      const report = advance(once, {}, 8 * HOUR);
      advance(twice, {}, 4 * HOUR);
      advance(twice, {}, 4 * HOUR);
      expect(difference(once, truth), `town ${seed}`).toBeLessThan(CLOSE);
      expect(difference(twice, once), `town ${seed}, twice`).toBeLessThan(CLOSE);
      expect([once.seconds, twice.seconds]).toEqual([8 * HOUR, 8 * HOUR]);

      expect(report.first, `town ${seed}`).toEqual(expected.first);
      expect(Math.abs(report.gold - once.gold)).toBeLessThanOrEqual(1e-9 * once.gold);
      const most = Math.max(...Object.values(expected.made));
      for (const good of GOODS) {
        expect(Math.abs(report.made[good] - expected.made[good]), `${good} in town ${seed}`).toBeLessThanOrEqual(CLOSE * most);
      }
    }
  });

  // In these two something drifts for weeks. They play about 600 and 500 single minutes for a year, most of 1,500 towns need 15.
  it.each([[318, 24], [421, 48]])("that do not settle are still right: town %i after %i hours", { timeout: 30_000 }, (seed, hours) => {
    compare(randomTown(seed, 1, 30), hours * HOUR);
  });

  // Each needs one bound on how far a jump may go: the first that of stocks and yards, the second that of gold. Else 1% is wrong.
  it.each([[2965, 20], [2998, 25]])("whose pace bends slowly are not stretched too far: town %i", (seed, most) => {
    compare(randomTown(seed, 1, most), 8 * HOUR);
  });

  it("are fast after a year, and the result can be saved", { timeout: 30_000 }, () => {
    let slowest = 0;
    for (let seed = 0; seed < 10; seed++) {
      const run = randomTown(seed, 20, 200);
      const start = performance.now();
      advance(run, {}, YEAR);
      slowest = Math.max(slowest, performance.now() - start);
      expect(run.seconds).toBe(YEAR);
      const save = { version: VERSION, savedAt: 1, run, forever: {}, settings: { sound: true, lessMotion: false } };
      expect(fromText(toText(save)), `town ${seed}`).toEqual({ save });
    }
    // The goal is one second. Twice that, because other agents keep the machine busy.
    expect(slowest).toBeLessThan(2000);
  });
});
