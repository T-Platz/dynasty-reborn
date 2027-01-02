// Where a building may stand and which land may be claimed. Prices are not asked here.
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { hexKey, neighbors, type Hex } from "../grid/hex";
import { buildable } from "../island/tile";
import type { Island, Tile } from "../island/types";
import type { Check, Run, Why } from "./types";

const HEIGHT: Record<"plain" | "hill", Tile["height"]> = { plain: 1, hill: 2 };

const refuse = (why: Why): Check => ({ ok: false, why });

/** The town by tile, so that a whole map can be checked quickly. The `moving` building is left out. */
function lookUp(run: Run, moving?: number) {
  const land = new Set(run.land.map(hexKey));
  const standing = new Map<string, BuildingType>();
  for (const building of run.buildings) {
    if (building.id !== moving) standing.set(hexKey(building.hex), building.type);
  }
  return { land, standing };
}

function checkPlace(island: Island, town: ReturnType<typeof lookUp>, type: BuildingType, hex: Hex): Check {
  const key = hexKey(hex);
  const tile = island.tiles.get(key);
  if (!buildable(tile)) return refuse("notBuildable");
  if (!town.land.has(key)) return refuse("notClaimed");
  if (town.standing.has(key)) return refuse("occupied");
  const { rule } = BUILDINGS[type];
  if (rule && "on" in rule && tile!.height !== HEIGHT[rule.on]) return refuse("wrongGround");
  if (rule && "touches" in rule && !neighbors(hex).some(next => town.standing.get(hexKey(next)) === rule.touches)) {
    return refuse("missingNeighbor");
  }
  return { ok: true };
}

function checkClaim(island: Island, land: Set<string>, hex: Hex): Check {
  const key = hexKey(hex);
  if (!buildable(island.tiles.get(key))) return refuse("notBuildable");
  if (land.has(key)) return refuse("alreadyClaimed");
  if (!neighbors(hex).some(next => land.has(hexKey(next)))) return refuse("notNextToLand");
  return { ok: true };
}

/** May a building of `type` stand on `hex`? `moving` is the id of the building that is moved there. */
export function fits(island: Island, run: Run, type: BuildingType, hex: Hex, moving?: number): Check {
  return checkPlace(island, lookUp(run, moving), type, hex);
}

/** Every tile where a building of `type` fits. `moving` as in `fits`. */
export function fittingTiles(island: Island, run: Run, type: BuildingType, moving?: number): Hex[] {
  const town = lookUp(run, moving);
  return run.land.filter(hex => checkPlace(island, town, type, hex).ok);
}

export function claimable(island: Island, run: Run, hex: Hex): Check {
  return checkClaim(island, new Set(run.land.map(hexKey)), hex);
}

export function claimableTiles(island: Island, run: Run): Hex[] {
  const land = new Set(run.land.map(hexKey));
  return [...island.tiles.values()].map(tile => tile.hex).filter(hex => checkClaim(island, land, hex).ok);
}
