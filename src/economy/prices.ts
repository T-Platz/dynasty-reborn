/**
 * What things cost. All prices are whole gold.
 *
 * Buildings and land: each price is rounded by itself.
 * Levels: the total from level 1 up to a level is rounded, and a price is the difference of two totals.
 * So buying levels one by one costs exactly as much as buying them at once, and one level differs
 * from its unrounded price by less than 1 gold. "Exactly" holds while the total fits into a whole
 * number of JavaScript (2^53, around level 250 with the present numbers); above that, to about 15 digits.
 */
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { FREE_HOUSES, LAND_PRICE } from "../data/rules";

const grown = ({ first, growth }: { first: number; growth: number }, steps: number) =>
  Math.round(first * growth ** steps);

/** The price of one more building when `owned` of this type stand. */
export function buildingPrice(type: BuildingType, owned: number): number {
  const free = type === "house" ? FREE_HOUSES : 0;
  return owned < free ? 0 : grown(BUILDINGS[type].price, owned - free);
}

/** The price of one more tile when `claimed` tiles beyond the start area belong to the town. */
export function landPrice(claimed: number): number {
  return grown(LAND_PRICE, claimed);
}

/** What all levels from 1 up to `level` cost together. */
function total(type: BuildingType, level: number): number {
  if (level <= 1) return 0;
  const levels = BUILDINGS[type].levels;
  if (!levels) return Infinity;
  const { first, growth } = levels;
  return Math.round(first * ((growth ** (level - 1) - 1) / (growth - 1)));
}

/** The price of lifting a building from level `from` to level `to`, which is not below `from`. */
export function levelPrice(type: BuildingType, from: number, to: number): number {
  return to === from ? 0 : total(type, to) - total(type, from);
}

/** How many levels above `from` the gold pays for. */
export function affordableLevels(type: BuildingType, from: number, gold: number): number {
  const levels = BUILDINGS[type].levels;
  if (!levels) return 0;
  const { first, growth } = levels;
  // The formula of `total` turned around gives the level almost exactly. Rounding can miss it by one.
  gold = Math.min(gold, Number.MAX_VALUE); // with endless gold the search below would never end
  const funds = Math.min(total(type, from) + gold, Number.MAX_VALUE);
  let to = Math.max(from, 1 + Math.floor(Math.log1p((funds / first) * (growth - 1)) / Math.log(growth)));
  while (to > from && levelPrice(type, from, to) > gold) to -= 1;
  while (levelPrice(type, from, to + 1) <= gold) to += 1;
  return to - from;
}
