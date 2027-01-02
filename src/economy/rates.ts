/**
 * What buildings and residents achieve. This is the only place that multiplies: base number, level, fields, tapping.
 * Renown, research and shrines will be added here and nowhere else. The data files count per minute, everything here per second.
 */
import { BUILDINGS } from "../data/buildings";
import { BOOST, RESIDENTS, YARD_SECONDS } from "../data/rules";
import { effect } from "./levels";
import type { Building } from "./types";

const SECONDS_PER_MINUTE = 60;

/** Goods that a building makes at normal speed. `fields` is how many of them touch it. */
export function output({ type, level }: Building, fields: number): number {
  const { makes, perField = 0 } = BUILDINGS[type];
  return makes ? ((makes.perMinute + perField * fields) * effect(level)) / SECONDS_PER_MINUTE : 0;
}

/** How many times faster than normal a building works right now. */
export function speed(building: Building): number {
  return building.boost > 0 ? BOOST.factor : 1;
}

/** Goods that fit into the yard of a building with this normal output. Tapping does not make it larger. */
export function yardSize(normalOutput: number): number {
  return normalOutput * YARD_SECONDS;
}

/** Goods that a storehouse collects, all kinds together. */
export function collectingPower({ type, level }: Building): number {
  return ((BUILDINGS[type].collects?.perMinute ?? 0) * effect(level)) / SECONDS_PER_MINUTE;
}

/** What a building adds to the limit of each good in the store. */
export function storeRoom({ type, level }: Building): number {
  return (BUILDINGS[type].collects?.room ?? 0) * effect(level);
}

export function residents({ type, level }: Building): number {
  return (BUILDINGS[type].residents ?? 0) * effect(level);
}

/** Bread that residents with a marketplace want to eat. */
export function breadNeed(people: number): number {
  return (people * RESIDENTS.breadNeed) / SECONDS_PER_MINUTE;
}

/** Gold that residents pay in any case. */
export function baseTax(people: number): number {
  return (people * RESIDENTS.baseTax) / SECONDS_PER_MINUTE;
}

/** Gold that residents with a marketplace pay on top when they get all the bread they need. */
export function breadTax(people: number): number {
  return (people * RESIDENTS.breadTax) / SECONDS_PER_MINUTE;
}
