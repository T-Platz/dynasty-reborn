import type { Hex } from "../grid/hex";

export interface Tile {
  hex: Hex;
  /** 0 coast, 1 plain, 2 hill */
  height: 0 | 1 | 2;
  cover: "none" | "forest" | "rock";
}

export interface Island {
  world: string;
  seed: number;
  /** By `hexKey`. A hex that is not listed is sea. */
  tiles: Map<string, Tile>;
  /** The land that a new town owns. */
  start: Hex[];
}
