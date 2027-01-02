// A barn under a thatched roof, with haystacks, sheep, a vegetable patch and a fence.
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

/** A sheep that looks toward `turn`, 0 is to the right. */
function sheep(tool: Tool, x: number, z: number, turn: number) {
  tool.at(x, 0, z, turn, () => {
    for (const dx of [-0.09, 0.09]) {
      for (const dz of [-0.06, 0.06]) tool.box(dx, 0, dz, 0.045, 0.12, 0.045, COLORS.timber);
    }
    tool.blob(0, 0.2, 0, 0.2, 0.15, 0.15, COLORS.wool);
    tool.blob(0.19, 0.27, 0, 0.09, 0.09, 0.08, COLORS.timber);
  });
}

const farmstead = sculpt(tool => {
  tool.at(-0.08, 0, -0.38, 0, () => {
    tool.box(0, 0, 0, 1.3, 0.52, 0.72, COLORS.wood);
    for (const x of [-0.65, -0.34, 0.34, 0.65]) tool.box(x, 0, 0.35, 0.08, 0.52, 0.06, COLORS.timber);
    tool.box(0, 0, 0.36, 0.46, 0.46, 0.05, COLORS.timber);
    for (const x of [-0.11, 0.11]) tool.box(x, 0.04, 0.39, 0.17, 0.38, 0.02, COLORS.plank);
    tool.roof(1.5, 1.3, [[0.5, 0.44], [0.28, 0.92], [0, 1.16]], COLORS.thatch, COLORS.plank);
    tool.box(0, 1.12, 0, 1.54, 0.1, 0.13, COLORS.wood);
  });
  for (const [x, z, size] of [[0.78, 0.18, 1], [0.6, 0.68, 0.72]] as const) {
    tool.round(x, 0, z, 0.24 * size, 0.29 * size, 0.24 * size, 7, COLORS.hay);
    tool.round(x, 0.24 * size, z, 0.34 * size, 0, 0.42 * size, 7, COLORS.hay);
    tool.box(x, 0.58 * size, z, 0.05, 0.2 * size, 0.05, COLORS.timber);
  }
  tool.box(-0.62, 0, 0.38, 0.5, 0.05, 0.54, COLORS.soil);
  for (const x of [-0.76, -0.62, -0.48]) {
    for (const z of [0.22, 0.38, 0.54]) tool.blob(x, 0.08, z, 0.07, 0.09, 0.08, COLORS.leaf);
  }
  sheep(tool, 0.04, 0.36, 0.3);
  sheep(tool, -0.06, 0.68, 2.9);
  for (let x = -0.72; x <= 0.3; x += 0.25) tool.box(x, 0, 0.9, 0.07, 0.28, 0.07, COLORS.timber);
  tool.box(-0.22, 0.17, 0.9, 1.05, 0.05, 0.04, COLORS.plank);
});

export const farm: Look = {
  shapes: { farmstead },
  parts: () => [{ shape: "farmstead" }],
};
