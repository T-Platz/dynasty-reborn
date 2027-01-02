import { describe, expect, it } from "vitest";
import { RANGES } from "../data/rules";
import { ISLAND, WORLDS, type World } from "../data/worlds";
import { distance, hexKey, neighbors, type Hex } from "../grid/hex";
import { generateIsland } from "./generate";
import { buildable } from "./tile";
import type { Island, Tile } from "./types";

const SEEDS = 100; // 500 were run once
const HUGE = [2 ** 31, 2 ** 32, 2 ** 32 + 1, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER, 1e300, -1e300];
const seeds = [...HUGE, ...Array.from({ length: SEEDS - HUGE.length }, (_, i) => i - SEEDS / 4)];
const MILLISECONDS = 20; // one island may take this long

/** A second world that only needs data: long from west to east, woody and stony. */
const MADE_UP: World = {
  id: "made-up",
  tiles: 180,
  pattern: 11,
  roughness: 2,
  grain: 2.5,
  land: [
    { x: -6, y: 0, r: 4.5 },
    { x: 0, y: 0, r: 5 },
    { x: 6, y: 1, r: 4.5 },
  ],
  bays: [{ x: 3, y: -5.5, r: 3 }],
  hills: { share: 0.3, spots: [{ x: 4, y: 0, r: 2 }, { x: -7, y: 0, r: 2 }] },
  beach: { share: 0.6, spots: [{ x: 0, y: 5, r: 2 }, { x: -11, y: 0, r: 2 }] },
  rock: { share: 0.1, spots: [{ x: 7, y: 2, r: 1 }, { x: -6, y: -3, r: 1 }] },
  forest: { share: 0.25, spots: [{ x: -4, y: 3, r: 1 }, { x: 8, y: -1, r: 1 }] },
  start: { x: 0, y: 0, tiles: 14, plains: 8, hills: 2 },
};

/** The size of every connected group among the hexes. */
function groups(hexes: Hex[]): number[] {
  const left = new Set(hexes.map(hexKey));
  const sizes: number[] = [];
  for (const first of hexes) {
    if (!left.delete(hexKey(first))) continue;
    const group = [first];
    for (let i = 0; i < group.length; i += 1) group.push(...neighbors(group[i]!).filter(hex => left.delete(hexKey(hex))));
    sizes.push(group.length);
  }
  return sizes;
}

const where = (island: Island, is: (tile: Tile) => boolean) => [...island.tiles.values()].filter(is).map(tile => tile.hex);
const touchesSea = (island: Island, hex: Hex) => neighbors(hex).some(next => !island.tiles.has(hexKey(next)));

function checkRules(world: World, island: Island): void {
  const name = `${world.id}, seed ${island.seed}`;
  expect(island.tiles.size, name).toBeGreaterThanOrEqual(ISLAND.leastTiles);
  expect(island.tiles.size, name).toBeLessThanOrEqual(ISLAND.mostTiles);
  for (const [key, tile] of island.tiles) expect(hexKey(tile.hex), name).toBe(key);
  expect(groups(where(island, () => true)), name).toHaveLength(1);
  expect(groups(where(island, buildable)), `${name}: buildable land`).toHaveLength(1);

  const coast = where(island, tile => touchesSea(island, tile.hex)).length;
  const kinds = {
    hills: where(island, t => t.height === 2),
    beach: where(island, t => t.height === 0),
    rock: where(island, t => t.cover === "rock"),
    forest: where(island, t => t.cover === "forest"),
  };
  for (const [kind, found] of Object.entries(kinds)) {
    expect(Math.min(...groups(found)), `${name}: ${kind} group`).toBeGreaterThanOrEqual(ISLAND.smallestGroup);
  }
  for (const kind of ["hills", "rock", "forest"] as const) {
    expect(kinds[kind].length, `${name}: ${kind}`).toBe(Math.round(world[kind].share * island.tiles.size));
  }
  // A seed may move the coast, and with it the number of tiles that touch the sea, by a few.
  expect(kinds.beach.length / coast, `${name}: beach`).toBeCloseTo(world.beach.share, 1);
  for (const hex of where(island, t => t.height === 0)) expect(touchesSea(island, hex), `${name}: beach`).toBe(true);

  const start = island.start.map(hex => island.tiles.get(hexKey(hex)));
  expect(start.every(buildable), `${name}: start`).toBe(true);
  expect(groups(island.start), `${name}: start`).toEqual([world.start.tiles]);
  expect(island.start.some(hex => touchesSea(island, hex)), `${name}: start at the sea`).toBe(false);
  const plains = start.filter(t => t!.height === 1).map(t => t!.hex);
  const millHills = start.filter(t => t!.height === 2 && plains.some(p => distance(p, t!.hex) <= RANGES.supply));
  expect(plains.length, `${name}: plains`).toBeGreaterThanOrEqual(world.start.plains);
  expect(millHills.length, `${name}: hills`).toBeGreaterThanOrEqual(world.start.hills);
}

/** Share of the places, land on either island, that hold the same kind of tile on both. */
function shared(a: Island, b: Island): number {
  const places = new Set([...a.tiles.keys(), ...b.tiles.keys()]);
  let same = 0;
  for (const key of places) {
    const one = a.tiles.get(key);
    const other = b.tiles.get(key);
    if (one && other && one.height === other.height && one.cover === other.cover) same += 1;
  }
  return same / places.size;
}

describe.each([...WORLDS, MADE_UP])("islands of the world $id", world => {
  const times: number[] = [];
  const islands = seeds.map(seed => {
    const before = performance.now();
    const island = generateIsland(world, seed);
    times.push(performance.now() - before);
    return island;
  });

  it("keeps every rule", () => {
    for (const island of islands) checkRules(world, island);
  });

  it("keeps the start area for every seed", () => {
    for (const island of islands) expect(island.start).toEqual(islands[0]!.start);
  });

  it("refuses data that cannot keep the rules", () => {
    const crowded = { ...world, start: { ...world.start, plains: world.start.tiles + 1 } };
    expect(() => generateIsland(crowded, 1)).toThrow(world.id);
  });

  it("gives the same island for the same seed", () => {
    for (const island of islands.slice(0, 10)) expect(generateIsland(world, island.seed)).toEqual(island);
    expect(islands[0]).toMatchObject({ world: world.id, seed: seeds[0] });
  });

  it("changes only details with the seed, and always something", () => {
    for (const [i, a] of islands.entries()) {
      for (const b of islands.slice(i + 1)) {
        const share = shared(a, b);
        expect(share, `seeds ${a.seed} and ${b.seed}`).toBeGreaterThanOrEqual(ISLAND.sharedBySeeds);
        expect(share, `seeds ${a.seed} and ${b.seed}`).toBeLessThan(1);
      }
    }
  });

  it("is quick to make", () => {
    // The fastest ones, because other programs may keep the machine busy.
    times.sort((a, b) => a - b);
    expect(times[Math.floor(times.length / 10)]).toBeLessThan(MILLISECONDS);
  });
});

// Saves keep only the world and the seed. Once the game is published, a failure here means that towns stand on a changed island:
// undo the change, or give it a world of its own. Never just copy the new numbers.
it("never changes the islands of saved games", () => {
  const print = (seed: number) => {
    const { tiles, start } = generateIsland(WORLDS.find(({ id }) => id === "green")!, seed);
    const text = [...tiles.values()].map(({ hex, height, cover }) => `${hexKey(hex)} ${height} ${cover}`).sort().join();
    let hash = 0;
    for (const sign of text + start.map(hexKey).sort().join()) hash = (Math.imul(hash, 31) + sign.charCodeAt(0)) >>> 0;
    return hash;
  };
  expect([1, 42, -7].map(print)).toEqual([3078716543, 1475011818, 1658395941]);
});
