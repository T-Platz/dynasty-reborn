// Everything the player can do. An action happens as a whole, or the run stays as it was.
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { BOOST, REFUND_SHARE, START_GOLD } from "../data/rules";
import type { Hex } from "../grid/hex";
import type { Island } from "../island/types";
import { claimable, fits } from "./placement";
import { affordableLevels, buildingPrice, landPrice, levelPrice } from "./prices";
import type { Action, Building, Check, Run, Why } from "./types";

const done = (): Check => ({ ok: true });
const refuse = (why: Why): Check => ({ ok: false, why });

export function newRun(island: Island): Run {
  return {
    world: island.world,
    seed: island.seed,
    seconds: 0,
    gold: START_GOLD,
    store: { wheat: 0, flour: 0, bread: 0 },
    land: island.start.map(({ q, r }) => ({ q, r })),
    buildings: [],
    nextId: 1,
  };
}

const find = (run: Run, id: number) => run.buildings.find(building => building.id === id);

const standing = (run: Run, type: BuildingType) => run.buildings.filter(building => building.type === type).length;

/** Takes the gold, if there is enough of it. */
function pay(run: Run, price: number): boolean {
  if (!Number.isFinite(price) || price > run.gold) return false;
  run.gold -= price;
  return true;
}

function build(island: Island, run: Run, type: BuildingType, { q, r }: Hex): Check {
  const place = fits(island, run, type, { q, r });
  if (!place.ok) return place;
  if (!pay(run, buildingPrice(type, standing(run, type)))) return refuse("tooExpensive");
  run.buildings.push({ id: run.nextId, type, hex: { q, r }, level: 1, yard: 0, boost: 0 });
  run.nextId += 1;
  return done();
}

function move(island: Island, run: Run, id: number, { q, r }: Hex): Check {
  const building = find(run, id);
  if (!building) return refuse("noBuilding");
  const place = fits(island, run, building.type, { q, r }, id);
  if (place.ok) building.hex = { q, r };
  return place;
}

function remove(run: Run, id: number): Check {
  const building = find(run, id);
  if (!building) return refuse("noBuilding");
  const { type, level } = building;
  // What the newest of its kind cost, so that removing and building again never pays.
  run.gold += REFUND_SHARE * (buildingPrice(type, standing(run, type) - 1) + levelPrice(type, 1, level));
  run.buildings.splice(run.buildings.indexOf(building), 1);
  return done();
}

/** The price of lifting each building to its level in `to`. */
const upgradePrice = (buildings: Building[], to: number[]) =>
  buildings.reduce((sum, { type, level }, i) => sum + levelPrice(type, level, to[i]!), 0);

/** The levels that the gold pays for, the lowest level always first. */
function mostLevels(buildings: Building[], gold: number): number[] {
  const raisedTo = (line: number) => buildings.map(building => Math.max(building.level, line));
  const paid = (to: number[]) => upgradePrice(buildings, to) <= gold;

  // The highest line that everything below it can be raised to, found by halving.
  // The lowest building could not get further even if it were alone.
  const lowest = buildings.reduce((low, building) => (building.level < low.level ? building : low));
  let line = lowest.level;
  let top = line + affordableLevels(lowest.type, line, gold);
  while (line < top) {
    const middle = Math.ceil((line + top) / 2);
    if (paid(raisedTo(middle))) line = middle;
    else top = middle - 1;
  }

  // What is left lifts some of the buildings on the line one level further, the oldest first.
  const to = raisedTo(line);
  to.forEach((level, i) => {
    if (level !== line) return;
    to[i] = line + 1;
    if (!paid(to)) to[i] = line;
  });
  return to;
}

function upgrade(run: Run, ids: number[], goal: number | "max"): Check {
  const wanted = new Set(ids);
  const buildings = run.buildings.filter(building => wanted.has(building.id));
  if (wanted.size === 0 || buildings.length < wanted.size) return refuse("noBuilding");
  if (buildings.some(building => !BUILDINGS[building.type].levels)) return refuse("noLevels");

  let to: number[];
  if (goal === "max") {
    to = mostLevels(buildings, run.gold);
    if (buildings.every((building, i) => to[i] === building.level)) return refuse("tooExpensive");
  } else {
    const level = Math.floor(goal);
    if (!buildings.some(building => level > building.level)) return refuse("levelReached");
    to = buildings.map(building => Math.max(building.level, level));
  }

  if (!pay(run, upgradePrice(buildings, to))) return refuse("tooExpensive");
  buildings.forEach((building, i) => (building.level = to[i]!));
  return done();
}

function claim(island: Island, run: Run, { q, r }: Hex): Check {
  const place = claimable(island, run, { q, r });
  if (!place.ok) return place;
  if (!pay(run, landPrice(run.land.length - island.start.length))) return refuse("tooExpensive");
  run.land.push({ q, r });
  return done();
}

function boost(run: Run, id: number, seconds: number): Check {
  const building = find(run, id);
  if (!building) return refuse("noBuilding");
  if (!BUILDINGS[building.type].makes) return refuse("cannotBoost");
  if (building.boost >= BOOST.longestSeconds) return refuse("boostFull");
  // Anything that is not a positive number adds nothing.
  if (seconds > 0) building.boost = Math.min(building.boost + seconds, BOOST.longestSeconds);
  return done();
}

export function act(island: Island, run: Run, action: Action): Check {
  switch (action.do) {
    case "build":
      return build(island, run, action.type, action.hex);
    case "move":
      return move(island, run, action.id, action.hex);
    case "remove":
      return remove(run, action.id);
    case "upgrade":
      return upgrade(run, action.ids, action.to);
    case "claim":
      return claim(island, run, action.hex);
    case "boost":
      return boost(run, action.id, action.seconds);
  }
}
