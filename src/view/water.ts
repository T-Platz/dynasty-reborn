// A calm, flat sea: around the coast a line of foam and a ring of lighter shallow water.
import * as THREE from "three";
import { DIRECTIONS, hexKey, toGround } from "../grid/hex";
import type { Island } from "../island/types";
import { SEA_LEVEL, TILE_RADIUS } from "./sizes";
import { Triangles, type Point } from "./triangles";

/** The water takes no light and no shadows, so its colors appear as they are written here. */
export const SEA = "#2e86a9";

/**
 * Lines around the coast: how far out, how round (times smoothed) and the colors of the bands between them.
 * The last one has the color of the sea, so that the ring fades into it.
 */
const RINGS = [
  // Under the land: a hill slopes into the water a little short of the edge of its tile.
  { out: -0.25, round: 0 },
  { out: 0.16, round: 0 },
  { out: 0.8, round: 3 },
  { out: 1.7, round: 8 },
];
const BANDS = [
  ["#e4f5ee", "#d2ede8"],
  ["#66c2c3", "#4aa9b5"],
  ["#4aa9b5", SEA],
] as const;

interface Spot {
  x: number;
  z: number;
}

/** One corner or middle of a coast edge, and the way out to sea from there, 1 long for each unit of distance. */
interface Shore extends Spot {
  out: Spot;
}

export function createWater(island: Island) {
  const triangles = new Triangles<THREE.Color>();
  const far = 300;
  const deep = new THREE.Color(SEA);
  // The sea lies well below the ring. Closer, it shines through as a thin line where a wall is seen nearly edge-on.
  const low = SEA_LEVEL - 0.5;
  triangles.add([[-far, low, -far], [-far, low, far], [far, low, far], [far, low, -far]], deep);

  for (const loop of coast(island)) {
    const rings = RINGS.map(({ out, round }) => {
      let line = loop.map(p => ({ x: p.x + p.out.x * out, z: p.z + p.out.z * out }));
      for (let n = 0; n < round; n += 1) line = smooth(line);
      return line.map(({ x, z }): Point => [x, SEA_LEVEL, z]);
    });
    BANDS.forEach(([inner, outer], band) => {
      const colors = [new THREE.Color(inner), new THREE.Color(outer)] as const;
      for (let i = 0; i < loop.length; i += 1) {
        const next = (i + 1) % loop.length;
        const [a, b] = [rings[band]!, rings[band + 1]!];
        triangles.add([a[i]!, a[next]!, b[next]!, b[i]!], [colors[0], colors[0], colors[1], colors[1]]);
      }
    });
  }
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mesh } = triangles.mesh((note, color) => color.copy(note), material);
  return mesh;
}

/** The coast as closed lines, with the land on the same side all the way. */
function coast(island: Island): Shore[][] {
  const name = ({ x, z }: Spot) => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  /** Every edge between land and sea, by the corner where it begins. */
  const edges = new Map<string, { from: Spot; to: Spot; out: Spot }>();
  for (const { hex } of island.tiles.values()) {
    const middle = toGround(hex, TILE_RADIUS);
    DIRECTIONS.forEach((step, i) => {
      if (island.tiles.has(hexKey({ q: hex.q + step.q, r: hex.r + step.r }))) return;
      const angle = (degrees: number, length: number) => ({
        x: length * Math.cos((degrees * Math.PI) / 180),
        z: length * Math.sin((degrees * Math.PI) / 180),
      });
      const corner = (degrees: number) => {
        const p = angle(degrees, TILE_RADIUS);
        return { x: middle.x + p.x, z: middle.z + p.z };
      };
      const from = corner(-60 * i - 30);
      edges.set(name(from), { from, to: corner(-60 * i + 30), out: angle(-60 * i, 1) });
    });
  }

  const loops: Shore[][] = [];
  while (edges.size > 0) {
    let edge = edges.values().next().value!;
    const chain: (typeof edge)[] = [];
    while (edges.delete(name(edge.from))) {
      chain.push(edge);
      edge = edges.get(name(edge.to)) ?? edge;
    }
    loops.push(
      chain.flatMap(({ from, to, out }, i) => {
        const before = chain[(i + chain.length - 1) % chain.length]!.out;
        // At a corner the lines of both edges meet: halfway between their directions, and a little further out.
        const stretch = 1 / (1 + before.x * out.x + before.z * out.z);
        return [
          { ...from, out: { x: (before.x + out.x) * stretch, z: (before.z + out.z) * stretch } },
          { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, out },
        ];
      }),
    );
  }
  return loops;
}

/** Rounds a closed line a little. */
function smooth(line: Spot[]): Spot[] {
  return line.map((p, i) => {
    const before = line[(i + line.length - 1) % line.length]!;
    const after = line[(i + 1) % line.length]!;
    return { x: (before.x + 2 * p.x + after.x) / 4, z: (before.z + 2 * p.z + after.z) / 4 };
  });
}
