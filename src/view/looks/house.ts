// Houses with wine-red roofs. The tile gets denser at each of the first milestones, up to four houses.
import { MILESTONES } from "../../data/rules";
import { chance } from "../triangles";
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look, Part } from "./types";

/** A door and two windows on the front of a wall that lies at `z`. */
function front(tool: Tool, z: number) {
  tool.box(-0.16, 0, z, 0.22, 0.39, 0.05, COLORS.timber);
  tool.box(0.22, 0.21, z, 0.21, 0.21, 0.05, COLORS.window);
}

/** Dark beams on the corners of a wall, from `y` up. */
function beams(tool: Tool, y: number, width: number, height: number, depth: number) {
  for (const x of [-width / 2, width / 2]) {
    for (const z of [-depth / 2, depth / 2]) tool.box(x, y, z, 0.08, height, 0.08, COLORS.timber);
  }
  tool.box(0, y + height - 0.07, 0, width + 0.06, 0.07, depth + 0.06, COLORS.timber);
}

const cottage = sculpt(tool => {
  tool.box(0, 0, 0, 0.9, 0.54, 0.66, COLORS.cream);
  beams(tool, 0, 0.9, 0.54, 0.66);
  front(tool, 0.34);
  tool.roof(1.05, 0.9, [[0.47, 0.5], [0, 1.04]], COLORS.roof, COLORS.cream);
  tool.box(0.26, 0.62, -0.16, 0.16, 0.54, 0.16, COLORS.darkStone);
  tool.blob(-0.52, 0.11, 0.24, 0.13, 0.15, 0.13, COLORS.leaf);
});

/** Two floors, the upper one sticking out, with the gable to the front. */
const tall = sculpt(tool => {
  tool.box(0, 0, 0, 0.68, 0.61, 0.63, COLORS.cream);
  front(tool, 0.33);
  tool.box(0, 0.61, 0, 0.8, 0.5, 0.75, COLORS.cream);
  beams(tool, 0.61, 0.8, 0.5, 0.75);
  for (const x of [-0.18, 0.18]) tool.box(x, 0.73, 0.39, 0.17, 0.22, 0.05, COLORS.window);
  tool.at(0, 0, 0, Math.PI / 2, () =>
    tool.roof(0.9, 0.75, [[0.5, 1.07], [0, 1.67]], COLORS.darkRoof, COLORS.cream));
});

const HALF = Math.PI / 2;

/** One hut, two houses, three houses, a dense corner of town with a small court. */
const STEPS: Part[][] = [
  [{ shape: "cottage", x: 0.05, z: -0.05 }],
  [{ shape: "cottage", x: -0.36, z: -0.33 }, { shape: "cottage", x: 0.36, z: 0.34, turn: HALF }],
  [
    { shape: "tall", x: -0.05, z: -0.47 },
    { shape: "cottage", x: -0.39, z: 0.31, turn: HALF },
    { shape: "cottage", x: 0.39, z: 0.2, turn: -0.25 },
  ],
  [
    { shape: "tall", x: -0.32, z: -0.4 },
    { shape: "tall", x: 0.37, z: -0.27, turn: HALF },
    { shape: "cottage", x: -0.35, z: 0.34, turn: HALF },
    { shape: "cottage", x: 0.28, z: 0.42, turn: 0.15 },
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
