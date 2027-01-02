/**
 * From a point of the screen to the tile that is seen there, and back. Pure math on the tiles, without 3D.
 *
 *   const picker = createPicker(island, () => camera, standing);     // the last one only with buildings
 *   const camera = createCamera({ …, tileWidth: TILE_WIDTH, land: picker.land, heightAt: picker.heightAt });
 *   picker.tileAt(x, y);                      // the tile under the finger, null on the open sea
 *   picker.screenOf(hex);                     // where the middle of its top is on the screen
 *   camera.moveTo(picker.spotOf(hex));
 *
 * A finger points along a ray from the camera. Followed from above, the first tile surface it reaches is the one that
 * is seen: the flat top, the bevel, a slope or a wall. So a hill rightly claims what it hides of the tile behind it.
 * Trees and rocks do not count. What `standing` tells of does, for `tileAt` only: a tap on a roof means its house.
 *
 * The shape of a tile comes from shape.ts, as that of the island does. A test compares both with rays through the mesh.
 */
import { fromGround, hexKey, neighbors, tilesWithin, toGround, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import type { Spot } from "./camera";
import type { Point } from "./gestures";
import { tileShape, type Ground } from "./shape";
import { SEA_LEVEL, TILE_RADIUS, topOf } from "./sizes";
import type { Point as Point3 } from "./triangles";

/** What picking needs of the camera. */
export interface Sight {
  pointAt(x: number, y: number, height: number): { x: number; z: number };
  screenOf(spot: Spot): Point;
}

/**
 * What stands on a tile, as an upright cylinder in its middle: `radius`, and `height` above the top of the tile.
 * A building fills less of the picture than a cylinder around it, so good values are about 0.85 of its own radius
 * (the mill 0.6) and 0.9 of its height. A ghost does not count as standing.
 */
export type Standing = (hex: Hex) => { height: number; radius: number } | null;

type Face = readonly [Point3, Point3, Point3];

/**
 * The surface of a tile as triangles: the top, the bevel and the slopes, as `addTile` in island.ts draws them.
 * Walls are not listed: they follow from a higher tile's side.
 */
function facesOf(island: Island, tile: Tile): Face[] {
  const { middle, top, hill, edges, corners } = tileShape(island, tile);
  const faces: Face[] = [];
  edges.forEach(({ lower, foot }, i) => {
    const [a, b] = [corners[i]!, corners[(i + 5) % 6]!];
    faces.push([[middle.x, top, middle.z], b.inner, a.inner]);
    if (hill && lower) {
      const footA: Point3 = [a.outer.x, foot, a.outer.z];
      const footB: Point3 = [b.outer.x, foot, b.outer.z];
      faces.push([a.inner, b.inner, footB], [a.inner, footB, footA]);
      // Where a groove between two hill tiles runs out, a notch leads down into it.
      if (a.tip !== a.inner) faces.push([a.inner, a.tip, footA]);
      if (b.tip !== b.inner) faces.push([b.inner, footB, b.tip]);
    } else {
      faces.push([a.inner, b.inner, b.tip], [a.inner, b.tip, a.tip]);
    }
  });
  return faces;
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

/**
 * The height at which the same ray first meets a cylinder around `middle` that reaches from `floor` to `roof`, or
 * -Infinity.
 */
function meetCylinder(base: Ground, lean: Ground, middle: Ground, radius: number, floor: number, roof: number): number {
  const x = base.x - middle.x;
  const z = base.z - middle.z;
  // The ray is inside where `a * y² + 2 * b * y + c` is not positive. One never looks straight down, so `a` is above 0.
  const a = lean.x * lean.x + lean.z * lean.z;
  const b = x * lean.x + z * lean.z;
  const c = x * x + z * z - radius * radius;
  if (b * b < a * c) return -Infinity;
  const root = Math.sqrt(b * b - a * c);
  const high = Math.min(roof, (root - b) / a);
  return high >= Math.max(floor, (-root - b) / a) ? high : -Infinity;
}

export type Picker = ReturnType<typeof createPicker>;

export function createPicker(island: Island, sight: () => Sight, standing?: Standing) {
  const faces = new Map([...island.tiles].map(([key, tile]) => [key, facesOf(island, tile)]));
  const highest = Math.max(...[...island.tiles.values()].map(topOf));

  /** The ray of a point of the screen, and the ground that it meets first. Nothing on the sea. */
  function cast(x: number, y: number) {
    const base = sight().pointAt(x, y, 0);
    const one = sight().pointAt(x, y, 1);
    const lean = { x: one.x - base.x, z: one.z - base.z };
    // The ray crosses less than a tile between the highest ground and the sea, so the tiles around are enough.
    const below = fromGround(base.x, base.z, TILE_RADIUS);
    let found: Hex | null = null;
    let height = -Infinity;
    for (const hex of [below, ...neighbors(below)]) {
      for (const face of faces.get(hexKey(hex)) ?? []) {
        const at = meet(face, base, lean, highest);
        if (at > height) [found, height] = [hex, at];
      }
    }
    return { base, lean, below, found, height };
  }

  function tileAt(x: number, y: number): Hex | null {
    let { base, lean, below, found, height } = cast(x, y);
    if (!standing) return found;
    // A roof is high up, so the ray may meet it far before the ground: a mill on a hill reaches two tiles back.
    for (const hex of tilesWithin(below, 2)) {
      const tile = island.tiles.get(hexKey(hex));
      const stands = tile && standing(hex);
      if (!stands) continue;
      const floor = topOf(tile);
      const at = meetCylinder(base, lean, toGround(hex, TILE_RADIUS), stands.radius, floor, floor + stands.height);
      if (at > height) [found, height] = [hex, at];
    }
    return found;
  }

  /** The middle of the top of a tile, in the scene. A missing tile is sea. */
  function spotOf(hex: Hex): Required<Spot> {
    const { x, z } = toGround(hex, TILE_RADIUS);
    return { x, y: topOf(island.tiles.get(hexKey(hex))), z };
  }

  return {
    /** The middle of every tile, for the limits of the camera. */
    land: [...island.tiles.values()].map(tile => toGround(tile.hex, TILE_RADIUS)),
    /** The height of the ground that is seen at a point of the screen, for the camera. Buildings do not count. */
    heightAt(x: number, y: number): number {
      const { found, height } = cast(x, y);
      return found ? height : SEA_LEVEL;
    },
    tileAt,
    spotOf,
    screenOf: (hex: Hex) => sight().screenOf(spotOf(hex)),
  };
}
