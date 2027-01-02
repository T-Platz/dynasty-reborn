/**
 * From a point of the screen to the tile that is seen there, and back. Pure math on the tiles, without 3D.
 *
 *   const picker = createPicker(island, () => camera);
 *   const camera = createCamera({ …, tileWidth: TILE_WIDTH, land: picker.land, heightAt: picker.heightAt });
 *   picker.tileAt(x, y);                      // the tile under the finger, null on the sea
 *   picker.screenOf(hex);                     // where the middle of its top is on the screen
 *   camera.moveTo(picker.spotOf(hex));
 *
 * A finger points along a ray from the camera. Followed from above, the first tile surface it reaches is the one that
 * is seen: the flat top, the bevel, a slope or a wall. So a hill rightly claims what it hides of the tile behind it.
 * Trees, rocks and buildings do not count, only the ground they stand on.
 *
 * The shape of a tile repeats the rules of `addTile` in island.ts. A test compares both with rays through the mesh.
 */
import { DIRECTIONS, fromGround, hexKey, neighbors, toGround, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import type { Spot } from "./camera";
import type { Point } from "./gestures";
import { BEVEL, BEVEL_RADIUS, HILL_SLOPE, SEA_LEVEL, TILE_RADIUS, topOf } from "./sizes";

/** What picking needs of the camera. */
export interface Sight {
  pointAt(x: number, y: number, height: number): { x: number; z: number };
  screenOf(spot: Spot): Point;
}

type Corner = readonly [x: number, y: number, z: number];
type Face = readonly [Corner, Corner, Corner];

export interface TileShape {
  /** The six corners of the flat top, corner `k` at -60k - 30 degrees. Marks on the ground stay inside. */
  rim: Corner[];
  /** The top, the bevel and the slopes as triangles. Walls are not listed: they follow from a higher tile's edge. */
  faces: Face[];
}

export function tileShape(island: Island, tile: Tile): TileShape {
  const middle = toGround(tile.hex, TILE_RADIUS);
  const top = topOf(tile);
  const hill = tile.height === 2;
  // Edge `i` faces neighbor `i`, which lies at -60i degrees.
  const edges = DIRECTIONS.map(step => {
    const hex = { q: tile.hex.q + step.q, r: tile.hex.r + step.r };
    const neighbor = island.tiles.get(hexKey(hex));
    const foot = neighbor === undefined ? SEA_LEVEL - 0.3 : topOf(neighbor) - BEVEL;
    return { middle: toGround(hex, TILE_RADIUS), lower: topOf(neighbor) < top, foot };
  });

  const corners = edges.map((edge, k) => {
    const other = edges[(k + 1) % 6]!;
    const angle = ((-60 * k - 30) * Math.PI) / 180;
    const at = (radius: number) => ({ x: middle.x + radius * Math.cos(angle), z: middle.z + radius * Math.sin(angle) });
    const outer = at(TILE_RADIUS);
    const corner = ({ x, z }: Ground, y: number): Corner => [x, y, z];
    if (!hill || (!edge.lower && !other.lower)) {
      return { outer, inner: corner(at(BEVEL_RADIUS), top), tip: corner(outer, top - BEVEL) };
    }
    // The top of a hill gives way to its slope here, toward the hill tiles that share the corner.
    const level = [edge, other].filter(e => !e.lower);
    const high = [middle, ...level.map(e => e.middle)];
    const toward = direction(outer, {
      x: high.reduce((sum, p) => sum + p.x, 0) / high.length,
      z: high.reduce((sum, p) => sum + p.z, 0) / high.length,
    });
    const end = { x: outer.x + toward.x * HILL_SLOPE, z: outer.z + toward.z * HILL_SLOPE };
    const meeting = corner(end, top);
    if (level.length === 0) return { outer, inner: meeting, tip: meeting };
    // The groove between two hill tiles runs on to the slope.
    const own = direction(level[0]!.middle, middle);
    const width = ((TILE_RADIUS - BEVEL_RADIUS) * Math.sqrt(3)) / 2;
    const back = width / Math.sqrt(3);
    const inner = { x: end.x + own.x * width - toward.x * back, z: end.z + own.z * width - toward.z * back };
    return { outer, inner: corner(inner, top), tip: corner(end, top - BEVEL) };
  });

  const faces: Face[] = [];
  edges.forEach(({ lower, foot }, i) => {
    const [a, b] = [corners[i]!, corners[(i + 5) % 6]!];
    faces.push([[middle.x, top, middle.z], b.inner, a.inner]);
    if (hill && lower) {
      const footA: Corner = [a.outer.x, foot, a.outer.z];
      const footB: Corner = [b.outer.x, foot, b.outer.z];
      faces.push([a.inner, b.inner, footB], [a.inner, footB, footA]);
      // Where a groove between two hill tiles runs out, a notch leads down into it.
      if (a.tip !== a.inner) faces.push([a.inner, a.tip, footA]);
      if (b.tip !== b.inner) faces.push([b.inner, footB, b.tip]);
    } else {
      faces.push([a.inner, b.inner, b.tip], [a.inner, b.tip, a.tip]);
    }
  });
  return { rim: corners.map(corner => corner.inner), faces };
}

interface Ground {
  x: number;
  z: number;
}

/** One unit of length from one place toward another. */
function direction(from: Ground, to: Ground): Ground {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
}

/**
 * The height at which a ray first meets this face, coming from above, or -Infinity. The ray is `base + y * lean`
 * on the ground at height `y`, and only heights from the sea up to `ceiling` count.
 */
function meet([a, b, c]: Face, base: Ground, lean: Ground, ceiling: number): number {
  const area = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(area) < 1e-9) return -Infinity;
  // The shares of the corners a, b and c in the place of the ray (barycentric). Each is `at + y * step`.
  const x = base.x - c[0];
  const z = base.z - c[2];
  const one = ((b[2] - c[2]) * x + (c[0] - b[0]) * z) / area;
  const oneStep = ((b[2] - c[2]) * lean.x + (c[0] - b[0]) * lean.z) / area;
  const two = ((c[2] - a[2]) * x + (a[0] - c[0]) * z) / area;
  const twoStep = ((c[2] - a[2]) * lean.x + (a[0] - c[0]) * lean.z) / area;

  // The ray is over the face between the heights where all three shares are positive.
  let low = SEA_LEVEL;
  let high = ceiling;
  const keep = (at: number, step: number) => {
    const edge = -(at + 1e-9) / step;
    if (step > 0) low = Math.max(low, edge);
    else if (step < 0) high = Math.min(high, edge);
    else if (at < -1e-9) high = -Infinity;
  };
  keep(one, oneStep);
  keep(two, twoStep);
  keep(1 - one - two, -oneStep - twoStep);
  if (low > high) return -Infinity;

  // How far the ray is above the face: `rise * y - depth`.
  const rise = 1 - oneStep * (a[1] - c[1]) - twoStep * (b[1] - c[1]);
  const depth = c[1] + one * (a[1] - c[1]) + two * (b[1] - c[1]);
  // Already under the surface where the ray arrives: it has hit a wall.
  if (rise * high <= depth) return high;
  return rise * low > depth ? -Infinity : depth / rise;
}

export type Picker = ReturnType<typeof createPicker>;

export function createPicker(island: Island, sight: () => Sight) {
  const shapes = new Map([...island.tiles].map(([key, tile]) => [key, tileShape(island, tile)]));
  const highest = Math.max(...[...island.tiles.values()].map(topOf));

  /** What is seen at a point of the screen: the tile and the height of the spot. Nothing on the sea. */
  function seen(x: number, y: number): { hex: Hex; height: number } | null {
    const base = sight().pointAt(x, y, 0);
    const one = sight().pointAt(x, y, 1);
    const lean = { x: one.x - base.x, z: one.z - base.z };
    // The ray crosses less than a tile between the highest ground and the sea, so the tiles around are enough.
    const below = fromGround(base.x, base.z, TILE_RADIUS);
    let found: Hex | null = null;
    let height = -Infinity;
    for (const hex of [below, ...neighbors(below)]) {
      for (const face of shapes.get(hexKey(hex))?.faces ?? []) {
        const at = meet(face, base, lean, highest);
        if (at > height) [found, height] = [hex, at];
      }
    }
    return found === null ? null : { hex: found, height };
  }

  /** The middle of the top of a tile, in the scene. A missing tile is sea. */
  function spotOf(hex: Hex): Required<Spot> {
    const { x, z } = toGround(hex, TILE_RADIUS);
    return { x, y: topOf(island.tiles.get(hexKey(hex))), z };
  }

  return {
    /** The middle of every tile, for the limits of the camera. */
    land: [...island.tiles.values()].map(tile => toGround(tile.hex, TILE_RADIUS)),
    /** The height of the ground that is seen at a point of the screen, for the camera. */
    heightAt: (x: number, y: number) => seen(x, y)?.height ?? SEA_LEVEL,
    tileAt: (x: number, y: number) => seen(x, y)?.hex ?? null,
    spotOf,
    screenOf: (hex: Hex) => sight().screenOf(spotOf(hex)),
  };
}
