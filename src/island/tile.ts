import type { Tile } from "./types";

/** Plain or hill without trees or rocks. A missing tile is sea. */
export function buildable(tile: Tile | undefined): boolean {
  return tile !== undefined && tile.height > 0 && tile.cover === "none";
}
