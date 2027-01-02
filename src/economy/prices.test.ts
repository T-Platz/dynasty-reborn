import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { FREE_HOUSES, LAND_PRICE } from "../data/rules";
import { affordableLevels, buildingPrice, landPrice, levelPrice } from "./prices";

const TOP = 2000;
const types = Object.keys(BUILDINGS) as BuildingType[];
const withLevels = types.filter(type => BUILDINGS[type].levels);
const without = types.filter(type => !BUILDINGS[type].levels);
const free = (type: BuildingType) => (type === "house" ? FREE_HOUSES : 0);

/** The same numbers from 0 to 1 in every run. */
function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("buildingPrice", () => {
  it("gives the first houses for nothing", () => {
    for (let owned = 0; owned < FREE_HOUSES; owned += 1) expect(buildingPrice("house", owned)).toBe(0);
  });

  it("starts at the first price and grows with every further building, in whole gold", () => {
    for (const type of types) {
      const { first, growth } = BUILDINGS[type].price;
      for (let paid = 0; paid < 30; paid += 1) {
        expect(buildingPrice(type, free(type) + paid), `${type} ${paid}`).toBe(Math.round(first * growth ** paid));
      }
    }
  });
});

describe("landPrice", () => {
  it("starts at the first price and grows with every claimed tile, in whole gold", () => {
    for (let claimed = 0; claimed < 100; claimed += 1) {
      expect(landPrice(claimed)).toBe(Math.round(LAND_PRICE.first * LAND_PRICE.growth ** claimed));
    }
  });
});

describe("levelPrice", () => {
  it("asks the first price for level 2 and nothing for no level", () => {
    for (const type of withLevels) {
      expect(levelPrice(type, 1, 2)).toBe(BUILDINGS[type].levels!.first);
      expect(levelPrice(type, 7, 7)).toBe(0);
    }
  });

  it("makes every level about `growth` times dearer, in whole gold", () => {
    for (const type of withLevels) {
      const { first, growth } = BUILDINGS[type].levels!;
      for (let level = 2; level <= 100; level += 1) {
        const price = levelPrice(type, level - 1, level);
        expect(Number.isInteger(price), `${type} ${level}`).toBe(true);
        // Rounding moves a price by less than 1 gold.
        expect(Math.abs(price - first * growth ** (level - 2))).toBeLessThan(1 + price * 1e-12);
      }
    }
  });

  it("is exactly the sum of the single levels, as long as a number can hold every gold piece", () => {
    const roll = dice(1);
    for (const type of withLevels) {
      for (let run = 0; run < 50; run += 1) {
        const from = 1 + Math.floor(roll() * 100);
        const to = from + Math.floor(roll() * 100);
        let sum = 0;
        for (let level = from; level < to; level += 1) sum += levelPrice(type, level, level + 1);
        expect(levelPrice(type, from, to), `${type} ${from} to ${to}`).toBe(sum);
        expect(Number.isSafeInteger(sum)).toBe(true);
      }
    }
  });

  it("is the sum of the single levels up to a very high level", () => {
    for (const type of withLevels) {
      let sum = 0;
      for (let level = 1; level < TOP; level += 1) {
        const price = levelPrice(type, level, level + 1);
        expect(price, `${type} ${level}`).toBeGreaterThan(0);
        sum += price;
        expect(levelPrice(type, 1, level + 1) / sum, `${type} ${level}`).toBeCloseTo(1, 12);
      }
      expect(Number.isFinite(sum)).toBe(true);
    }
  });

  it("can never be paid for a building without levels", () => {
    for (const type of without) {
      expect(levelPrice(type, 1, 1)).toBe(0);
      expect(levelPrice(type, 1, 2)).toBe(Infinity);
    }
  });
});

describe("affordableLevels", () => {
  /** Buys `levels` levels with this gold, and one more would be too much. */
  function check(type: BuildingType, from: number, gold: number) {
    const levels = affordableLevels(type, from, gold);
    const where = `${type} from ${from} with ${gold} gives ${levels}`;
    expect(Number.isSafeInteger(levels) && levels >= 0, where).toBe(true);
    expect(levelPrice(type, from, from + levels), where).toBeLessThanOrEqual(gold);
    expect(levelPrice(type, from, from + levels + 1), where).toBeGreaterThan(gold);
  }

  it("never buys one level too many or too few, in 1,000 random cases", () => {
    const roll = dice(2);
    for (let run = 0; run < 1000; run += 1) {
      const type = withLevels[run % withLevels.length]!;
      const from = 1 + Math.floor(roll() * (run % 2 ? 100 : TOP));
      // Often the gold is exactly the price of some levels, or a little less or more.
      const price = levelPrice(type, from, from + Math.floor(roll() * 60));
      const gold = [price, Math.max(0, price - 1), price * (1 - 1e-9), price + 0.5, roll() * 10 ** (roll() * 30)][run % 5]!;
      check(type, from, gold);
    }
  });

  it("buys nothing without gold and copes with any amount of it", () => {
    for (const type of withLevels) {
      expect(affordableLevels(type, 1, 0)).toBe(0);
      expect(affordableLevels(type, TOP, 0)).toBe(0);
      check(type, 1, Number.MAX_VALUE);
      check(type, TOP, levelPrice(type, TOP, TOP + 1));
    }
  });

  it("buys nothing for a building without levels", () => {
    for (const type of without) expect(affordableLevels(type, 1, Number.MAX_VALUE)).toBe(0);
  });
});

it("endless gold buys many levels and does not hang", () => {
  const levels = affordableLevels("farm", 1, Infinity);
  expect(levels).toBeGreaterThan(1000);
  expect(Number.isFinite(levels)).toBe(true);
});
