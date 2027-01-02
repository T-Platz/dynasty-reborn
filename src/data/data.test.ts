import { describe, expect, it } from "vitest";
import { BUILDINGS } from "./buildings";
import { GOODS } from "./goods";
import { LAND_PRICE } from "./rules";

const all = Object.values(BUILDINGS);
const ROOM_MINUTES = 5; // a storehouse must not fill up sooner than this by its own collecting

describe("data", () => {
  it("has exactly one building for every good", () => {
    for (const good of GOODS) {
      expect(all.filter(building => building.makes?.good === good)).toHaveLength(1);
    }
  });

  it("knows every ingredient and makes it earlier in the chain", () => {
    for (const { makes } of all) {
      if (!makes?.from) continue;
      expect(GOODS).toContain(makes.from.good);
      expect(GOODS.indexOf(makes.from.good)).toBeLessThan(GOODS.indexOf(makes.good));
      expect(makes.from.amount).toBeGreaterThan(0);
    }
  });

  it("has prices that grow", () => {
    const prices = [LAND_PRICE, ...all.map(building => building.price), ...all.flatMap(building => building.levels ?? [])];
    for (const price of prices) {
      expect(price.first).toBeGreaterThan(0);
      expect(price.growth).toBeGreaterThan(1);
    }
  });

  it("gives a storehouse room for some minutes of its own collecting", () => {
    const stores = all.flatMap(building => building.collects ?? []);
    expect(stores.length).toBeGreaterThan(0);
    for (const { perMinute, room } of stores) expect(room).toBeGreaterThanOrEqual(ROOM_MINUTES * perMinute);
  });
});
