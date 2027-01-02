import { BUILDINGS, type BuildingType } from "../data/buildings";
import { RANGES } from "../data/rules";
import { distance } from "../grid/hex";
import type { Building } from "./types";

/**
 * Who is connected with whom. Every property has one list for each building, in the order of `buildings`,
 * and a list holds positions in `buildings`, nearest first. A list that does not fit a building is empty.
 */
export interface Links {
  /** Farm: the fields that touch it. */
  fields: number[][];
  /** Field: the farms that it touches. */
  farms: number[][];
  /** Producer with an ingredient: the producers of it in range. Goods flow the other way, so `share` needs this turned round. */
  suppliers: number[][];
  /** Producer: the storehouses in range. */
  storehouses: number[][];
  /** House: the marketplaces in range. */
  marketplaces: number[][];
}

const TOUCHING = 1;

/** The type that a building of this type has to touch, if that is its rule. */
function neededNeighbor(type: BuildingType): BuildingType | undefined {
  const { rule } = BUILDINGS[type];
  return rule && "touches" in rule ? rule.touches : undefined;
}

export function findLinks(buildings: readonly Building[]): Links {
  // Among equally near buildings the older one comes first, however `buildings` is ordered.
  const oldestFirst = [...buildings.keys()].sort((a, b) => buildings[a]!.id - buildings[b]!.id);

  function near(from: Building, range: number, wanted: (type: BuildingType) => boolean): number[] {
    const away = (i: number) => distance(from.hex, buildings[i]!.hex);
    return oldestFirst.filter(i => wanted(buildings[i]!.type) && away(i) <= range).sort((a, b) => away(a) - away(b));
  }

  const links: Links = { fields: [], farms: [], suppliers: [], storehouses: [], marketplaces: [] };
  for (const building of buildings) {
    const { makes, perField, residents } = BUILDINGS[building.type];
    // A field is whatever has to touch a building that gets something from every touching field.
    const farm = neededNeighbor(building.type);
    const ingredient = makes?.from?.good;

    links.fields.push(perField ? near(building, TOUCHING, type => neededNeighbor(type) === building.type) : []);
    links.farms.push(farm && BUILDINGS[farm].perField ? near(building, TOUCHING, type => type === farm) : []);
    links.suppliers.push(ingredient ? near(building, RANGES.supply, type => BUILDINGS[type].makes?.good === ingredient) : []);
    links.storehouses.push(makes ? near(building, RANGES.storehouse, type => !!BUILDINGS[type].collects) : []);
    links.marketplaces.push(residents ? near(building, RANGES.marketplace, type => type === "marketplace") : []);
  }
  return links;
}
