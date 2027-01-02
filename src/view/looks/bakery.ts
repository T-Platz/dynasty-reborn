// A half-timbered house, a domed brick oven with a tall chimney, and bread: on a table and large on the roof.
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

/** A loaf with two light cuts across its top. */
function loaf(tool: Tool, x: number, y: number, z: number, size: number) {
  tool.blob(x, y, z, 1.25 * size, 0.75 * size, 0.8 * size, COLORS.bread);
  for (const dx of [-0.4, 0.35]) tool.blob(x + dx * size, y + 0.5 * size, z, 0.2 * size, 0.2 * size, 0.62 * size, COLORS.crust);
}

const bakehouse = sculpt(tool => {
  tool.at(-0.28, 0, -0.34, 0, () => {
    tool.box(0, 0, 0, 0.9, 0.6, 0.62, COLORS.cream);
    for (const x of [-0.45, 0, 0.45]) tool.box(x, 0, 0.31, 0.07, 0.6, 0.06, COLORS.timber);
    tool.box(0, 0.54, 0, 0.96, 0.07, 0.68, COLORS.timber);
    tool.box(-0.23, 0.2, 0.31, 0.2, 0.22, 0.05, COLORS.window);
    tool.box(0.23, 0, 0.31, 0.2, 0.38, 0.05, COLORS.timber);
    tool.roof(1.06, 0.9, [[0.45, 0.56], [0, 1.08]], COLORS.brown, COLORS.cream);
  });
  // The oven with its chimney behind it.
  tool.box(0.58, 0, -0.34, 0.26, 1.5, 0.26, COLORS.stone);
  tool.box(0.58, 1.5, -0.34, 0.36, 0.14, 0.36, COLORS.darkStone);
  tool.round(0.58, 0, 0.08, 0.45, 0.45, 0.24, 8, COLORS.stone);
  tool.round(0.58, 0.24, 0.08, 0.42, 0.37, 0.2, 8, COLORS.brick);
  tool.round(0.58, 0.44, 0.08, 0.37, 0.2, 0.18, 8, COLORS.brick);
  tool.round(0.58, 0.62, 0.08, 0.2, 0, 0.08, 8, COLORS.brick);
  tool.box(0.58, 0.24, 0.47, 0.26, 0.22, 0.08, COLORS.timber);
  tool.box(0.58, 0.26, 0.5, 0.18, 0.1, 0.04, COLORS.yellow);
  // A table with loaves in front of the door.
  tool.box(-0.3, 0.26, 0.5, 0.86, 0.07, 0.42, COLORS.plank);
  for (const x of [-0.68, 0.08]) tool.box(x, 0, 0.5, 0.07, 0.28, 0.32, COLORS.timber);
  for (const [x, z] of [[-0.58, 0.44], [-0.3, 0.56], [-0.02, 0.44]] as const) loaf(tool, x, 0.42, z, 0.13);
  // The sign: a giant loaf on the ridge of the roof, with three cuts across.
  tool.blob(-0.28, 1.18, -0.34, 0.47, 0.23, 0.27, COLORS.bread, true);
  for (const x of [-0.18, 0, 0.18]) {
    tool.at(-0.28 + x, 1.37, -0.34, 0.6, () => tool.box(0, 0, 0, 0.07, 0.05, 0.38 - Math.abs(x) * 0.6, COLORS.crust));
  }
});

export const bakery: Look = {
  shapes: { bakehouse },
  parts: () => [{ shape: "bakehouse" }],
};
