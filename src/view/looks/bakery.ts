// A half-timbered house, a domed brick oven with a tall chimney, and bread: on a table and large on the roof.
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

/** A loaf with two light cuts across its top. */
function loaf(tool: Tool, x: number, y: number, z: number, size: number) {
  tool.blob(x, y, z, 1.25 * size, 0.75 * size, 0.8 * size, COLORS.bread);
  for (const dx of [-0.4, 0.35]) tool.blob(x + dx * size, y + 0.5 * size, z, 0.2 * size, 0.2 * size, 0.62 * size, COLORS.crust);
}

const bakehouse = sculpt(tool => {
  tool.at(-0.3, 0, -0.33, 0, () => {
    tool.box(0, 0, 0, 0.98, 0.62, 0.66, COLORS.cream);
    for (const x of [-0.49, 0, 0.49]) tool.box(x, 0, 0.33, 0.07, 0.62, 0.06, COLORS.timber);
    tool.box(0, 0.56, 0, 1.04, 0.07, 0.72, COLORS.timber);
    tool.box(-0.25, 0.2, 0.33, 0.22, 0.23, 0.05, COLORS.window);
    tool.box(0.25, 0, 0.33, 0.22, 0.4, 0.05, COLORS.timber);
    tool.roof(1.14, 0.98, [[0.47, 0.58], [0, 1.12]], COLORS.brown, COLORS.cream);
  });
  // The oven with its chimney behind it.
  tool.box(0.6, 0, -0.34, 0.28, 1.5, 0.28, COLORS.stone);
  tool.box(0.6, 1.5, -0.34, 0.38, 0.14, 0.38, COLORS.darkStone);
  tool.round(0.6, 0, 0.1, 0.49, 0.49, 0.24, 8, COLORS.stone);
  tool.round(0.6, 0.24, 0.1, 0.46, 0.4, 0.2, 8, COLORS.brick);
  tool.round(0.6, 0.44, 0.1, 0.4, 0.22, 0.18, 8, COLORS.brick);
  tool.round(0.6, 0.62, 0.1, 0.22, 0, 0.08, 8, COLORS.brick);
  tool.box(0.6, 0.24, 0.52, 0.28, 0.22, 0.08, COLORS.timber);
  tool.box(0.6, 0.26, 0.55, 0.2, 0.1, 0.04, COLORS.yellow);
  // A table with loaves in front of the door.
  tool.box(-0.3, 0.26, 0.55, 0.94, 0.07, 0.44, COLORS.plank);
  for (const x of [-0.72, 0.12]) tool.box(x, 0, 0.55, 0.07, 0.28, 0.34, COLORS.timber);
  for (const [x, z] of [[-0.6, 0.49], [-0.3, 0.62], [0, 0.49]] as const) loaf(tool, x, 0.43, z, 0.14);
  // The sign: a giant loaf on the ridge of the roof, with three cuts across.
  tool.blob(-0.3, 1.22, -0.33, 0.51, 0.25, 0.29, COLORS.bread, true);
  for (const x of [-0.19, 0, 0.19]) {
    tool.at(-0.3 + x, 1.43, -0.33, 0.6, () => tool.box(0, 0, 0, 0.07, 0.05, 0.4 - Math.abs(x) * 0.6, COLORS.crust));
  }
});

export const bakery: Look = {
  shapes: { bakehouse },
  parts: () => [{ shape: "bakehouse" }],
};
