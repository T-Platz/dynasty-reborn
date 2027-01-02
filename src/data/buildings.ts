import type { Good } from "./goods";

export type BuildingType = "farm" | "field" | "mill" | "bakery" | "storehouse" | "house" | "marketplace";

export interface BuildingData {
  /** Gold. `first` is the price of the first one that is paid for, every further one costs `growth` times more. */
  price: { first: number; growth: number };
  /** Gold. `first` buys level 2, every further level costs `growth` times more. Missing: has no levels. */
  levels?: { first: number; growth: number };
  rule?: { on: "plain" | "hill" } | { touches: BuildingType };
  /** Goods per minute at level 1. `from.amount` is what one made good needs of `from.good`. */
  makes?: { good: Good; perMinute: number; from?: { good: Good; amount: number } };
  /** Goods per minute at level 1 that every touching field adds. */
  perField?: number;
  /** At level 1: goods per minute it takes from yards, all goods together, and how much it adds to the limit of each good. */
  collects?: { perMinute: number; room: number };
  /** Residents at level 1. */
  residents?: number;
}

export const BUILDINGS: Record<BuildingType, BuildingData> = {
  farm: {
    price: { first: 20, growth: 1.5 },
    levels: { first: 15, growth: 1.12 },
    rule: { on: "plain" },
    makes: { good: "wheat", perMinute: 8 },
    perField: 3,
  },
  field: {
    price: { first: 5, growth: 1.15 },
    rule: { touches: "farm" },
  },
  mill: {
    price: { first: 40, growth: 1.6 },
    levels: { first: 30, growth: 1.12 },
    rule: { on: "hill" },
    makes: { good: "flour", perMinute: 12, from: { good: "wheat", amount: 2 } },
  },
  bakery: {
    price: { first: 50, growth: 1.6 },
    levels: { first: 35, growth: 1.12 },
    makes: { good: "bread", perMinute: 10, from: { good: "flour", amount: 1 } },
  },
  storehouse: {
    price: { first: 30, growth: 1.8 },
    levels: { first: 25, growth: 1.13 },
    collects: { perMinute: 20, room: 150 },
  },
  house: {
    price: { first: 15, growth: 1.3 },
    levels: { first: 10, growth: 1.14 },
    residents: 4,
  },
  marketplace: {
    price: { first: 25, growth: 2 },
  },
};
