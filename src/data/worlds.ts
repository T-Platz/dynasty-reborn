/**
 * The worlds and the numbers that shape their islands. A world draws the pattern, a seed only moves single tiles.
 * Places are measured in tile widths from the middle of the map: x to the east, y to the south, toward the player.
 */

/** A round place on the map, with its radius `r`. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}

/** One kind of ground: how much of it there is and around which spots its groups grow. */
export interface Patches {
  share: number;
  spots: Spot[];
}

export interface World {
  id: string;
  /** Tiles of land. Tidying the coast may add or take a few. */
  tiles: number;
  /** Picks the world's own unevenness of coast and groups, the same on every island. */
  pattern: number;
  /** How far, in tiles, this unevenness pushes a border in or out. */
  roughness: number;
  /** Width in tiles of one bulge or dent. */
  grain: number;
  /** The body of the island and its tongues of land. */
  land: Spot[];
  /** Where the sea cuts into it. */
  bays: Spot[];
  /** Share of all land tiles. */
  hills: Patches;
  /** Share of the tiles that touch the sea. They lie low and cannot be built on. */
  beach: Patches;
  /** Share of all land tiles. */
  rock: Patches;
  /** Share of all land tiles. */
  forest: Patches;
  /** The land of a new town: its middle and size, and what it must hold at least. */
  start: { x: number; y: number; tiles: number; plains: number; hills: number };
}

/** What every island of every world keeps. */
export const ISLAND = {
  /** Fewest and most tiles of land. */
  leastTiles: 150,
  mostTiles: 250,
  /** Fewest tiles that a group of hills, beach, rock or forest may have. */
  smallestGroup: 2,
  /** Two islands of one world have at least this share of their tiles in common. */
  sharedBySeeds: 0.85,
};

/** A green, gentle island: a wide middle, a tongue of land to the north, a headland to the south-west. */
const GREEN: World = {
  id: "green",
  tiles: 200,
  pattern: 3,
  roughness: 2.4,
  grain: 3,
  land: [
    { x: 0, y: 0, r: 6.5 },
    { x: 2.5, y: -6.5, r: 4 },
    { x: -4, y: 6, r: 4 },
    { x: 5.5, y: 3, r: 3 },
  ],
  bays: [
    { x: -8, y: -0.5, r: 4 },
    { x: 3, y: 8.5, r: 4 },
    { x: -3.5, y: -8, r: 3.5 },
    { x: 9, y: -2.5, r: 2.5 },
  ],
  hills: {
    share: 0.2,
    spots: [
      { x: 2, y: -1, r: 1.8 },
      { x: 1.5, y: -6, r: 2.2 },
      { x: -4, y: 4, r: 1.6 },
    ],
  },
  beach: {
    share: 0.35,
    spots: [
      { x: 0, y: 9, r: 3 },
      { x: -6, y: -1, r: 2.5 },
      { x: 8, y: 2, r: 2 },
    ],
  },
  rock: {
    share: 0.05,
    spots: [
      { x: 2, y: -7, r: 1 },
      { x: -5, y: 6, r: 1 },
      { x: 5.5, y: -1, r: 1 },
    ],
  },
  forest: {
    share: 0.18,
    spots: [
      { x: -4, y: -4, r: 2.5 },
      { x: 2.5, y: 5, r: 2 },
      { x: 5, y: -5, r: 1.5 },
      { x: -3, y: 7.5, r: 1 },
    ],
  },
  start: { x: 0, y: 0, tiles: 19, plains: 12, hills: 2 },
};

export const WORLDS: World[] = [GREEN];
