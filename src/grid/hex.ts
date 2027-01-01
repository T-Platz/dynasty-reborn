/**
 * Hex tiles in axial coordinates, with a corner pointing away from the viewer.
 * Pure math without 3D, so that the economy and its tests can use it.
 */
export interface Hex {
  readonly q: number;
  readonly r: number;
}

export const DIRECTIONS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export const hexKey = ({ q, r }: Hex): string => `${q},${r}`;

export const neighbors = ({ q, r }: Hex): Hex[] => DIRECTIONS.map(d => ({ q: q + d.q, r: r + d.r }));

/** Steps from one tile to another. Touching tiles are 1 apart. */
export function distance(a: Hex, b: Hex): number {
  const q = a.q - b.q;
  const r = a.r - b.r;
  return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
}

/** All tiles at most `range` steps away, the middle included. */
export function tilesWithin(middle: Hex, range: number): Hex[] {
  const tiles: Hex[] = [];
  for (let q = -range; q <= range; q += 1) {
    for (let r = Math.max(-range, -q - range); r <= Math.min(range, -q + range); r += 1) {
      tiles.push({ q: middle.q + q, r: middle.r + r });
    }
  }
  return tiles;
}

/** Middle of a tile on the ground. `size` is the distance from the middle to a corner. */
export function toGround({ q, r }: Hex, size: number): { x: number; z: number } {
  return { x: size * Math.sqrt(3) * (q + r / 2), z: size * 1.5 * r };
}

/** The tile that holds a point on the ground. */
export function fromGround(x: number, z: number, size: number): Hex {
  const r = z / (size * 1.5);
  const q = x / (size * Math.sqrt(3)) - r / 2;
  const s = -q - r;
  let wholeQ = Math.round(q);
  let wholeR = Math.round(r);
  const wholeS = Math.round(s);
  // Rounding can break q + r + s = 0. The coordinate that moved furthest is corrected.
  const offQ = Math.abs(wholeQ - q);
  const offR = Math.abs(wholeR - r);
  const offS = Math.abs(wholeS - s);
  if (offQ > offR && offQ > offS) wholeQ = -wholeR - wholeS;
  else if (offR > offS) wholeR = -wholeQ - wholeS;
  return { q: wholeQ + 0, r: wholeR + 0 }; // + 0 turns -0 into 0
}
