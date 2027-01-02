import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { BOOST, RESIDENTS, YARD_SECONDS } from "../data/rules";
import { effect } from "./levels";
import { baseTax, breadNeed, breadTax, collectingPower, output, residents, speed, storeRoom, yardSize } from "./rates";
import type { Building } from "./types";

const TYPES = Object.keys(BUILDINGS) as BuildingType[];
const LEVELS = [1, 2, 10, 57];
const building = (type: BuildingType, level = 1, boost = 0): Building => ({ id: 1, type, hex: { q: 0, r: 0 }, level, yard: 0, boost });

describe("rates", () => {
  it("multiply the numbers of every building by what its level does, per second", () => {
    for (const type of TYPES) {
      const { makes, collects, residents: people } = BUILDINGS[type];
      for (const level of LEVELS) {
        const one = building(type, level);
        expect(output(one, 0), type).toBeCloseTo(((makes?.perMinute ?? 0) / 60) * effect(level), 9);
        expect(collectingPower(one), type).toBeCloseTo(((collects?.perMinute ?? 0) / 60) * effect(level), 9);
        expect(storeRoom(one), type).toBeCloseTo((collects?.room ?? 0) * effect(level), 9);
        expect(residents(one), type).toBeCloseTo((people ?? 0) * effect(level), 9);
      }
    }
  });

  it("add every touching field before the level counts", () => {
    const { makes, perField } = BUILDINGS.farm;
    for (const level of LEVELS) {
      expect(output(building("farm", level), 3)).toBeCloseTo(((makes!.perMinute + 3 * perField!) / 60) * effect(level), 9);
    }
  });

  it("speed up a building as long as seconds of it are left", () => {
    expect(speed(building("mill"))).toBe(1);
    expect(speed(building("mill", 1, 0.5))).toBe(BOOST.factor);
  });

  it("size a yard by time", () => {
    expect(yardSize(3)).toBe(3 * YARD_SECONDS);
  });

  it("give what residents eat and pay per second", () => {
    expect(breadNeed(60)).toBeCloseTo(RESIDENTS.breadNeed, 9);
    expect(baseTax(60)).toBeCloseTo(RESIDENTS.baseTax, 9);
    expect(breadTax(60)).toBeCloseTo(RESIDENTS.breadTax, 9);
  });
});
