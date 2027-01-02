/**
 * The shape of one tile, from its neighbors: where its flat top ends and where the edge around it leads down.
 * The mesh of the island, picking and the marks on the tiles all build on it, so that they cannot drift apart.
 */
import { DIRECTIONS, hexKey, toGround } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import { BEVEL, BEVEL_RADIUS, HILL_SLOPE, SEA_LEVEL, TILE_RADIUS, topOf } from "./sizes";
import type { Point } from "./triangles";

export interface Ground {
  x: number;
  z: number;
}

/** What lies beyond one side of a tile. */
export interface Edge {
  /** The tile there, by `hexKey`, also if it is sea, and its middle. */
  next: string;
  middle: Ground;
  lower: boolean;
  /** Where a wall or slope ends: at the rim of the neighbor, or a little under the water. */
  foot: number;
}

export interface Corner {
  /** The corner of the hexagon. */
  outer: Ground;
  /** Where the flat top ends. */
  inner: Point;
  /** Where the bevel or the slope of the corner ends. The very same point as `inner` if there is neither. */
  tip: Point;
}

export function tileShape(island: Island, tile: Tile) {
  const middle = toGround(tile.hex, TILE_RADIUS);
  const top = topOf(tile);
  const hill = tile.height === 2;
  // Edge `i` faces neighbor `i`, which lies at -60i degrees.
  const edges: Edge[] = DIRECTIONS.map(step => {
    const hex = { q: tile.hex.q + step.q, r: tile.hex.r + step.r };
    const neighbor = island.tiles.get(hexKey(hex));
    const foot = neighbor === undefined ? SEA_LEVEL - 0.3 : topOf(neighbor) - BEVEL;
    return { next: hexKey(hex), middle: toGround(hex, TILE_RADIUS), lower: topOf(neighbor) < top, foot };
  });
  const point = ({ x, z }: Ground, y: number): Point => [x, y, z];

  // Corner `k` lies between the edges `k` and `k + 1`, at -60k - 30 degrees.
  const corners: Corner[] = edges.map((edge, k) => {
    const other = edges[(k + 1) % 6]!;
    const angle = ((-60 * k - 30) * Math.PI) / 180;
    const at = (radius: number) => ({ x: middle.x + radius * Math.cos(angle), z: middle.z + radius * Math.sin(angle) });
    const outer = at(TILE_RADIUS);
    if (!hill || (!edge.lower && !other.lower)) {
      return { outer, inner: point(at(BEVEL_RADIUS), top), tip: point(outer, top - BEVEL) };
    }
    // The top of a hill gives way to its slope here. The corner moves toward the hill tiles that share it,
    // by the same rule for all of them, so that their tops and slopes meet without a gap.
    const level = [edge, other].filter(e => !e.lower);
    const high = [middle, ...level.map(e => e.middle)];
    const toward = direction(outer, {
      x: high.reduce((sum, p) => sum + p.x, 0) / high.length,
      z: high.reduce((sum, p) => sum + p.z, 0) / high.length,
    });
    const end = { x: outer.x + toward.x * HILL_SLOPE, z: outer.z + toward.z * HILL_SLOPE };
    const meeting = point(end, top);
    if (level.length === 0) return { outer, inner: meeting, tip: meeting };
    // Two hill tiles share this corner. The groove between them runs on, at full width, to the slope.
    const own = direction(level[0]!.middle, middle);
    const width = ((TILE_RADIUS - BEVEL_RADIUS) * Math.sqrt(3)) / 2;
    const back = width / Math.sqrt(3);
    const inner = { x: end.x + own.x * width - toward.x * back, z: end.z + own.z * width - toward.z * back };
    return { outer, inner: point(inner, top), tip: point(end, top - BEVEL) };
  });

  return { middle, top, hill, edges, corners };
}

/** One unit of length from one place toward another. */
function direction(from: Ground, to: Ground): Ground {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
}
