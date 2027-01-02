import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { RANGES } from "../data/rules";
import { distance, tilesWithin, type Hex } from "../grid/hex";
import { findLinks, type Links } from "./links";
import type { Building } from "./types";

const TYPES = Object.keys(BUILDINGS) as BuildingType[];
const PRODUCERS = TYPES.filter(type => BUILDINGS[type].makes);
const MIDDLE = { q: 0, r: 0 };

/** All tiles exactly `steps` away from the middle. */
const ring = (steps: number) => tilesWithin(MIDDLE, steps).filter(hex => distance(MIDDLE, hex) === steps);

/** Buildings with the ids 1, 2, 3 and so on. */
const town = (...places: [BuildingType, Hex][]): Building[] =>
  places.map(([type, hex], i) => ({ id: i + 1, type, hex, level: 1, yard: 0, boost: 0 }));

/** A town with buildings of all types in turn. */
const mixed = (count: number): Building[] =>
  town(...tilesWithin(MIDDLE, 8).slice(0, count).map((hex, i): [BuildingType, Hex] => [TYPES[i % TYPES.length]!, hex]));

/** `to` is in the list of `from` on every tile at `range`, and on none that is one step further. */
function expectRange(list: keyof Links, from: BuildingType, to: BuildingType, range: number) {
  const listed = (hex: Hex) => findLinks(town([from, MIDDLE], [to, hex]))[list][0];
  for (const hex of ring(range)) expect(listed(hex), `${to} in ${list} of ${from}`).toEqual([1]);
  for (const hex of ring(range + 1)) expect(listed(hex), `${to} too far for ${from}`).toEqual([]);
}

describe("links", () => {
  it("connects a producer with the makers of its ingredient within the supply range", () => {
    let chains = 0;
    for (const type of PRODUCERS) {
      const from = BUILDINGS[type].makes!.from;
      for (const other of TYPES) {
        if (from && BUILDINGS[other].makes?.good === from.good) {
          expectRange("suppliers", type, other, RANGES.supply);
          chains += 1;
        } else {
          expect(findLinks(town([type, MIDDLE], [other, ring(1)[0]!])).suppliers[0]).toEqual([]);
        }
      }
    }
    expect(chains).toBeGreaterThan(0);
  });

  it("lists the suppliers nearest first", () => {
    const buildings = town(["mill", MIDDLE], ["farm", { q: RANGES.supply, r: 0 }], ["farm", { q: -1, r: 0 }]);
    expect(findLinks(buildings).suppliers[0]).toEqual([2, 1]);
  });

  it("connects every producer with the storehouses in range", () => {
    for (const type of PRODUCERS) expectRange("storehouses", type, "storehouse", RANGES.storehouse);
  });

  it("connects a house with the marketplaces in range", () => {
    expectRange("marketplaces", "house", "marketplace", RANGES.marketplace);
  });

  it("connects farms and fields that touch", () => {
    expectRange("fields", "farm", "field", 1);
    expectRange("farms", "field", "farm", 1);
  });

  it("counts a field for every farm it touches", () => {
    const links = findLinks(town(
      ["farm", { q: -1, r: 0 }],
      ["farm", { q: 1, r: 0 }],
      ["field", MIDDLE],
      ["field", { q: -2, r: 0 }],
    ));
    expect(links.fields.map(list => list.length)).toEqual([2, 1, 0, 0]);
    expect(links.farms).toEqual([[], [], [0, 1], [0]]);
  });

  it("lists every partner in range and nobody else", () => {
    // The middle is surrounded by one of every other type, and three partners stand one step further.
    const partners = (from: BuildingType, partner: BuildingType, list: keyof Links) => {
      const others = TYPES.filter(type => type !== partner);
      const further = ring(2).slice(0, 3).map((hex): [BuildingType, Hex] => [partner, hex]);
      const touching = others.map((type, i): [BuildingType, Hex] => [type, ring(1)[i]!]);
      const found = findLinks(town([from, MIDDLE], ...touching, ...further))[list][0];
      expect(found, `${partner} near ${from}`).toEqual([0, 1, 2].map(i => i + 1 + others.length));
    };
    partners("bakery", "storehouse", "storehouses");
    partners("house", "marketplace", "marketplaces");
    partners("mill", "farm", "suppliers");
  });

  it("gives a building no list that does not fit it", () => {
    const around = ring(1);
    const buildings = town(...TYPES.map((type, i): [BuildingType, Hex] => [type, i < around.length ? around[i]! : MIDDLE]));
    const links = findLinks(buildings);
    buildings.forEach(({ type }, i) => {
      const { makes, residents, perField } = BUILDINGS[type];
      if (!makes?.from) expect(links.suppliers[i], type).toEqual([]);
      if (!makes) expect(links.storehouses[i], type).toEqual([]);
      if (!residents) expect(links.marketplaces[i], type).toEqual([]);
      if (!perField) expect(links.fields[i], type).toEqual([]);
      if (type !== "field") expect(links.farms[i], type).toEqual([]);
    });
  });

  it("does not depend on the order of the buildings", () => {
    const buildings = mixed(60);
    const byId = (list: Building[]) =>
      Object.entries(findLinks(list)).map(([name, lists]: [string, number[][]]) => [
        name,
        Object.fromEntries(lists.map((others, i) => [list[i]!.id, others.map(other => list[other]!.id)])),
      ]);
    const shuffled = [...buildings].sort((a, b) => ((a.id * 37) % 61) - ((b.id * 37) % 61));
    expect(byId(shuffled)).toEqual(byId(buildings));
    expect(byId([...buildings].reverse())).toEqual(byId(buildings));
  });

  it("is fast enough for a large town", () => {
    const buildings = mixed(200);
    expect(buildings).toHaveLength(200);
    const times = Array.from({ length: 5 }, () => {
      const start = performance.now();
      findLinks(buildings);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(5);
  });
});
