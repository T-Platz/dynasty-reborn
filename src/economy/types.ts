import type { BuildingType } from "../data/buildings";
import type { Good } from "../data/goods";
import type { Hex } from "../grid/hex";

export interface Building {
  id: number;
  type: BuildingType;
  hex: Hex;
  /** Starts at 1, also for types without levels. */
  level: number;
  /** Finished goods that wait to be taken. */
  yard: number;
  /** Seconds of speed-up left. */
  boost: number;
}

/** What a prestige reset will clear. Plain data, saved as it is. */
export interface Run {
  world: string;
  seed: number;
  /** How long the economy has run, time away included. */
  seconds: number;
  gold: number;
  store: Record<Good, number>;
  /** All claimed tiles, the start area included. */
  land: Hex[];
  buildings: Building[];
  /** The `id` of the next new building. */
  nextId: number;
}

/** What stays after a reset. Renown and research come here later. */
export interface Forever {}

export interface Settings {
  sound: boolean;
  lessMotion: boolean;
}

export interface Save {
  version: number;
  /** Milliseconds since 1970. */
  savedAt: number;
  run: Run;
  forever: Forever;
  settings: Settings;
}

/** Why something is refused. */
export type Why =
  // placing and moving, in the order in which they are checked
  | "notBuildable" // sea, coast, forest or rock
  | "notClaimed"
  | "occupied"
  | "wrongGround" // the rule asks for a plain or a hill
  | "missingNeighbor" // the rule asks for a touching building
  // claiming, besides "notBuildable"
  | "alreadyClaimed"
  | "notNextToLand"
  // other actions
  | "tooExpensive"
  | "noBuilding" // there is none with this id
  | "noLevels"
  | "levelReached" // the goal of an upgrade is not above the level
  | "cannotBoost" // it makes nothing
  | "boostFull"
  // loading a save
  | "notASave" // some other text
  | "damaged" // cut off or changed
  | "tooNew" // saved by a newer version of the game
  | "badData"; // readable, but a value in it is impossible

export type Check = { ok: true } | { ok: false; why: Why };

export type Action =
  | { do: "build"; type: BuildingType; hex: Hex }
  | { do: "move"; id: number; hex: Hex }
  | { do: "remove"; id: number }
  | { do: "upgrade"; ids: number[]; to: number | "max" }
  | { do: "claim"; hex: Hex }
  | { do: "boost"; id: number; seconds: number };

export interface Overview {
  goldPerMinute: number;
  /** `made` and `used` are per minute. */
  goods: Record<Good, { stock: number; limit: number; made: number; used: number }>;
  /** `breadShare` goes from 0 to 1. */
  residents: { all: number; withMarketplace: number; breadShare: number };
  /** By id. `running` goes from 0 to 1. */
  buildings: Map<number, { running: number; sign: Sign | null }>;
  bottleneck: { kind: "making"; good: Good } | { kind: "collecting" | "marketplace" | "houses" };
}

export type Sign = "noGoods" | "notCollected" | "noStorehouse" | "storeFull" | "noFarm" | "noMarketplace";

export interface AwayReport {
  seconds: number;
  gold: number;
  made: Record<Good, number>;
  /** The good that ran full or empty first. */
  first: { good: Good; became: "full" | "empty" } | null;
}
