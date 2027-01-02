// A round stone tower with four large sails.
import { COLORS, sculpt } from "./shapes";
import type { Look } from "./types";

const tower = sculpt(tool => {
  tool.round(0, 0, 0, 0.66, 0.46, 1.6, 8, COLORS.cream);
  tool.round(0, 0, 0, 0.72, 0.66, 0.3, 8, COLORS.stone);
  tool.round(0, 1.55, 0, 0.55, 0.55, 0.12, 8, COLORS.timber);
  tool.round(0, 1.67, 0, 0.62, 0, 0.66, 8, COLORS.darkRoof);
  tool.box(0, 0, 0.62, 0.28, 0.48, 0.12, COLORS.timber);
  tool.blob(0.58, 0.15, 0.52, 0.17, 0.19, 0.15, COLORS.cloth);
  tool.blob(0.78, 0.12, 0.28, 0.14, 0.16, 0.14, COLORS.cloth);
});

/** Where the sails turn, and how far in front of the middle. */
const HUB = 1.45;
const FRONT = 0.58;

const sails = sculpt(tool => {
  for (let i = 0; i < 4; i += 1) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    // A flat piece of the sail: from `a` to `b` along the arm and from `c` to `d` across it.
    const flat = (a: number, b: number, c: number, d: number, z: number, color: string) => {
      const at = (r: number, side: number): [number, number, number] =>
        [r * cos - side * sin, HUB + r * sin + side * cos, z];
      tool.face([at(a, c), at(b, c), at(b, d), at(a, d)], color);
    };
    flat(0, 1.0, -0.045, 0.045, FRONT + 0.02, COLORS.timber);
    flat(0.22, 0.98, 0.04, 0.34, FRONT, COLORS.cloth);
    for (const r of [0.22, 0.47, 0.72, 0.95]) flat(r, r + 0.035, 0.04, 0.36, FRONT + 0.01, COLORS.wood);
    flat(0.22, 0.98, 0.32, 0.36, FRONT + 0.01, COLORS.wood);
  }
  tool.box(0, HUB - 0.1, FRONT - 0.04, 0.2, 0.2, 0.2, COLORS.timber);
});

export const mill: Look = {
  shapes: { tower, sails },
  parts: () => [{ shape: "tower" }, { shape: "sails", spins: true }],
};
