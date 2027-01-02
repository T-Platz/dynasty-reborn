// A large barn under a dark slate roof, with barrels, crates and sacks in front.
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

function barrel(tool: Tool, x: number, z: number) {
  tool.round(x, 0, z, 0.16, 0.2, 0.21, 8, COLORS.plank);
  tool.round(x, 0.21, z, 0.2, 0.16, 0.21, 8, COLORS.plank, COLORS.wood);
  for (const y of [0.07, 0.31]) tool.round(x, y, z, 0.205, 0.205, 0.045, 8, COLORS.timber);
}

function crate(tool: Tool, x: number, y: number, z: number, size: number, turn: number) {
  tool.at(x, y, z, turn, () => {
    tool.box(0, 0, 0, size, size, size, COLORS.plank);
    tool.box(0, size - 0.02, 0, size + 0.02, 0.04, 0.05, COLORS.timber);
    tool.box(0, size / 2 - 0.025, 0, size + 0.03, 0.05, size + 0.03, COLORS.timber);
  });
}

const warehouse = sculpt(tool => {
  tool.at(0, 0, -0.25, 0, () => {
    tool.box(0, 0, 0, 1.5, 0.16, 0.9, COLORS.stone);
    tool.box(0, 0.16, 0, 1.42, 0.56, 0.82, COLORS.wood);
    for (const x of [-0.71, -0.47, 0.47, 0.71]) tool.box(x, 0.16, 0.41, 0.07, 0.56, 0.05, COLORS.timber);
    tool.box(0, 0, 0.43, 0.62, 0.56, 0.08, COLORS.timber);
    for (const x of [-0.15, 0.15]) {
      tool.box(x, 0.06, 0.47, 0.25, 0.44, 0.02, COLORS.plank);
      tool.box(x, 0.25, 0.49, 0.25, 0.05, 0.02, COLORS.timber);
    }
    tool.roof(1.62, 1.42, [[0.53, 0.66], [0.38, 1.1], [0, 1.34]], COLORS.slate, COLORS.plank);
    tool.box(0, 1.3, 0, 1.66, 0.08, 0.1, COLORS.timber);
  });
  barrel(tool, 0.8, 0.38);
  barrel(tool, 0.56, 0.72);
  crate(tool, -0.68, 0, 0.5, 0.38, 0.2);
  crate(tool, -0.68, 0.4, 0.5, 0.27, -0.4);
  crate(tool, -0.28, 0, 0.74, 0.3, -0.1);
  tool.blob(0.12, 0.17, 0.78, 0.19, 0.22, 0.16, COLORS.cloth);
  tool.blob(0.36, 0.12, 0.54, 0.17, 0.16, 0.16, COLORS.cloth);
});

export const storehouse: Look = {
  shapes: { warehouse },
  parts: () => [{ shape: "warehouse" }],
};
