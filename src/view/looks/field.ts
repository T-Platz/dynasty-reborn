// Wheat with a fence around it. Fields that touch share their wheat across the edge of their tiles and
// have no fence there, so that they look like one large field.
//
// A tile is cut into six pieces, one around each corner, each between the middles of two sides. A side with a field
// beyond it is reached by the wheat, the others end inside the tile, behind a fence. So there are four pieces.
import { DIRECTIONS } from "../../grid/hex";
import { FLAT_RADIUS, TILE_WIDTH } from "../sizes";
import { chance, type Point } from "../triangles";
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

/** From the middle of the tile to the fence, and to the side of the tile. */
const FENCE = (FLAT_RADIUS * Math.sqrt(3)) / 2;
const EDGE = TILE_WIDTH / 2;
const SOIL = 0.05;
/** Under this the bevel between two tiles is hidden. */
const FOOT = -0.16;
/** Between the middles of two stalks of wheat. */
const STEP = 0.26;

interface Ground {
  x: number;
  z: number;
}

/** The way to the middle of the sides of the piece around the first corner: to the right and to the back right. */
const BACK: Ground = { x: 0.5, z: -Math.sqrt(3) / 2 };
/** Half the width of a field where it crosses to the next one: nearly as wide as the tile, so that fields grow together. */
const NECK = 0.98;

const along = (a: Ground, b: Ground, share: number): Ground => ({ x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share });

/** The same place, seen in the mirror that swaps the two sides of the piece. */
const mirror = ({ x, z }: Ground): Ground => ({
  x: x / 2 - (z * Math.sqrt(3)) / 2,
  z: (-x * Math.sqrt(3)) / 2 - z / 2,
});

/**
 * The outline of a piece from the middle of its first side to the middle of its second one, and between which of
 * these places a fence stands. Where only one side is joined, the field goes on toward it as a straight strip.
 */
function outline(first: boolean, second: boolean): { places: Ground[]; fences: number[] } {
  const corner = { x: FENCE, z: -FENCE / Math.sqrt(3) };
  /** Where the edge of the strip leaves the field's own hexagon. */
  const waist = { x: (FENCE + BACK.z * NECK) / BACK.x, z: -NECK };
  const ahead = { x: FENCE, z: 0 };
  const toward = { x: BACK.x * FENCE, z: BACK.z * FENCE };
  const across = { x: EDGE, z: 0 };
  const strip = { x: EDGE, z: -NECK };
  if (first && second) return { places: [across, { x: EDGE, z: -EDGE / Math.sqrt(3) }, mirror(across)], fences: [] };
  if (first) return { places: [across, strip, waist, toward], fences: [1, 2] };
  if (second) return { places: [ahead, mirror(waist), mirror(strip), mirror(across)], fences: [0, 1] };
  return { places: [ahead, corner, toward], fences: [0, 1] };
}

function piece(first: boolean, second: boolean) {
  const { places, fences } = outline(first, second);
  return sculpt(tool => {
    const at = ({ x, z }: Ground, y: number): Point => [x, y, z];
    tool.face([{ x: 0, z: 0 }, ...places].map(p => at(p, SOIL)), COLORS.stubble);
    for (let i = 1; i < places.length; i += 1) {
      const [a, b] = [places[i - 1]!, places[i]!];
      tool.face([at(a, FOOT), at(b, FOOT), at(b, SOIL), at(a, SOIL)], COLORS.soil);
    }
    wheat(tool, places, fences);
    for (const i of fences) fence(tool, places[i]!, places[i + 1]!);
  });
}

/** Above 0 if `p` lies left of the way from `a` to `b`, seen from above, and then by this distance. */
function inward(a: Ground, b: Ground, p: Ground): number {
  return ((b.z - a.z) * (p.x - a.x) - (b.x - a.x) * (p.z - a.z)) / Math.hypot(b.x - a.x, b.z - a.z);
}

/** The distance from `p` to the nearest place between `a` and `b`. */
function gap(a: Ground, b: Ground, p: Ground): number {
  const [x, z] = [b.x - a.x, b.z - a.z];
  const share = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z)));
  return Math.hypot(a.x + x * share - p.x, a.z + z * share - p.z);
}

/** Stalks in rows that are a little out of line, within the piece and clear of its fences. */
function wheat(tool: Tool, places: Ground[], fences: number[]) {
  const middle = { x: 0, z: 0 };
  const row = (STEP * Math.sqrt(3)) / 2;
  for (let j = -8; j <= 0; j += 1) {
    for (let i = 0; i <= 8; i += 1) {
      const x = (i + (j % 2 === 0 ? 0.25 : 0.75)) * STEP + (chance(i, j, 1) - 0.5) * 0.08;
      const spot = { x, z: (j + 0.5) * row + (chance(i, j, 2) - 0.5) * 0.08 };
      // The outline seen from the middle, side by side. Toward the next field, stalks reach a little over the edge,
      // so that no bare line shows there.
      const inside = places.some((b, k) => {
        const a = places[k - 1];
        return a && inward(middle, a, spot) >= 0 && inward(middle, b, spot) < 0
          && inward(a, b, spot) > (fences.includes(k - 1) ? 0 : -0.09);
      });
      if (!inside || fences.some(k => gap(places[k]!, places[k + 1]!, spot) < 0.13)) continue;
      const color = COLORS.wheat[Math.floor(chance(i, j, 3) * COLORS.wheat.length)]!;
      tool.round(spot.x, SOIL, spot.z, 0.15, 0, 0.13 + 0.07 * chance(i, j, 4), 4, color);
    }
  }
}

/** A rail on posts, a little inside the line, which has the field on its left. */
function fence(tool: Tool, a: Ground, b: Ground) {
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  const inside = { x: (0.04 * (b.z - a.z)) / long, z: (-0.04 * (b.x - a.x)) / long };
  const [from, to] = [{ x: a.x + inside.x, z: a.z + inside.z }, { x: b.x + inside.x, z: b.z + inside.z }];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const turn = Math.atan2(from.z - to.z, to.x - from.x);
  // A very short piece of fence is a rail only.
  const posts = Math.floor(length / 0.3 + 0.2);
  for (let i = 0; i < posts; i += 1) {
    const { x, z } = along(from, to, (i + 0.5) / posts);
    tool.box(x, 0, z, 0.08, 0.34, 0.08, COLORS.timber);
  }
  const { x, z } = along(from, to, 0.5);
  tool.at(x, 0, z, turn, () => tool.box(0, 0.23, 0, length, 0.06, 0.05, COLORS.wood));
}

export const field: Look = {
  shapes: {
    open: piece(false, false),
    first: piece(true, false),
    second: piece(false, true),
    full: piece(true, true),
  },
  parts({ hex }, touching, flat) {
    const joined = DIRECTIONS.map((step, i) => flat[i]!
      && touching.some(other => other.type === "field" && other.hex.q === hex.q + step.q && other.hex.r === hex.r + step.r));
    // Corner `k` lies between the sides `k` and `k + 1`.
    return joined.map((first, k) => {
      const second = joined[(k + 1) % 6]!;
      const shape = first && second ? "full" : first ? "first" : second ? "second" : "open";
      return { shape, turn: (k * Math.PI) / 3 };
    });
  },
};
