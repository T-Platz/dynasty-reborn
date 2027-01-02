// Houses with wine-red roofs. The tile gets denser at each of the first milestones, up to four houses.
import { MILESTONES } from "../../data/rules";
import { chance } from "../triangles";
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look, Part } from "./types";

/** A door and two windows on the front of a wall that lies at `z`. */
function front(tool: Tool, z: number) {
  tool.box(-0.14, 0, z, 0.2, 0.36, 0.05, COLORS.timber);
  tool.box(0.2, 0.2, z, 0.19, 0.2, 0.05, COLORS.window);
}

/** Dark beams on the corners of a wall, from `y` up. */
function beams(tool: Tool, y: number, width: number, height: number, depth: number) {
  for (const x of [-width / 2, width / 2]) {
    for (const z of [-depth / 2, depth / 2]) tool.box(x, y, z, 0.08, height, 0.08, COLORS.timber);
  }
  tool.box(0, y + height - 0.07, 0, width + 0.06, 0.07, depth + 0.06, COLORS.timber);
}

const cottage = sculpt(tool => {
  tool.box(0, 0, 0, 0.8, 0.52, 0.6, COLORS.cream);
  beams(tool, 0, 0.8, 0.52, 0.6);
  front(tool, 0.31);
  tool.roof(0.94, 0.8, [[0.42, 0.48], [0, 1]], COLORS.roof, COLORS.cream);
  tool.box(0.23, 0.6, -0.14, 0.15, 0.52, 0.15, COLORS.darkStone);
  tool.blob(-0.5, 0.1, 0.18, 0.13, 0.14, 0.13, COLORS.leaf);
});

/** Two floors, the upper one sticking out, with the gable to the front. */
const tall = sculpt(tool => {
  tool.box(0, 0, 0, 0.64, 0.6, 0.6, COLORS.cream);
  front(tool, 0.31);
  tool.box(0, 0.6, 0, 0.76, 0.5, 0.72, COLORS.cream);
  beams(tool, 0.6, 0.76, 0.5, 0.72);
  for (const x of [-0.17, 0.17]) tool.box(x, 0.72, 0.37, 0.16, 0.22, 0.05, COLORS.window);
  tool.at(0, 0, 0, Math.PI / 2, () =>
    tool.roof(0.86, 0.72, [[0.48, 1.06], [0, 1.65]], COLORS.darkRoof, COLORS.cream));
});

const HALF = Math.PI / 2;

/** One hut, two houses, three houses, a dense corner of town with a small court. */
const STEPS: Part[][] = [
  [{ shape: "cottage", x: 0.05, z: -0.05 }],
  [{ shape: "cottage", x: -0.36, z: -0.34 }, { shape: "cottage", x: 0.36, z: 0.34, turn: HALF }],
  [
    { shape: "tall", x: -0.05, z: -0.5 },
    { shape: "cottage", x: -0.43, z: 0.33, turn: HALF },
    { shape: "cottage", x: 0.46, z: 0.2, turn: -0.25 },
  ],
  [
    { shape: "tall", x: -0.36, z: -0.43 },
    { shape: "tall", x: 0.4, z: -0.3, turn: HALF },
    { shape: "cottage", x: -0.4, z: 0.38, turn: HALF },
    { shape: "cottage", x: 0.31, z: 0.49, turn: 0.15 },
  ],
];

export const house: Look = {
  shapes: { cottage, tall },
  parts({ level, hex }) {
    const step = Math.min(STEPS.length - 1, MILESTONES.levels.filter(milestone => milestone <= level).length);
    // Some tiles are the mirror image, and each stands a little differently, so that no street looks copied.
    const side = chance(hex.q, hex.r, 3) < 0.5 ? -1 : 1;
    const jitter = (chance(hex.q, hex.r, 4) - 0.5) * 0.3;
    return STEPS[step]!.map(({ shape, x = 0, z = 0, turn = 0 }) => ({ shape, x: side * x, z, turn: side * turn + jitter }));
  },
};
