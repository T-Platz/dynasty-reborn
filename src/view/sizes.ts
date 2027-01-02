// The measures of the board, in units of the scene. Camera, picking, highlights and buildings build on them.
//
// A tile is a small stage for one building with its garden, about 14 m of the real world, so 1 unit is about 4 m.
// A house of 6 to 9 m then stands about 2 units high: a toy on a board, taller than a hill step and about half as
// wide as its tile. Numbers stay small, and the light of stage.js fits without tuning.
import type { Tile } from "../island/types";

/** From the middle of a tile to a corner. The size for `toGround` and `fromGround`. */
export const TILE_RADIUS = 2;
/** From flat side to flat side, as the tiles lie across the screen. */
export const TILE_WIDTH = TILE_RADIUS * Math.sqrt(3);
/** The flat top of a tile reaches to this radius. From there the edge is beveled down by `BEVEL`. */
export const BEVEL_RADIUS = 0.91 * TILE_RADIUS;
export const BEVEL = 0.12;
/** Where a hill meets lower ground, its top ends this much further in, and a slope leads down. */
export const HILL_SLOPE = 0.3 * TILE_RADIUS;
/** Within this distance of its middle every tile is flat, hills included. Buildings and marks stay inside. */
export const FLAT_RADIUS = 1.2;
export const SEA_LEVEL = 0;

/** Height of the top of coast, plain and hill. */
const TOPS = [0.16, 0.6, 1.4] as const;

/** Height of the top of a tile. A missing tile is sea. */
export const topOf = (tile: Tile | undefined): number => (tile === undefined ? SEA_LEVEL : TOPS[tile.height]);
