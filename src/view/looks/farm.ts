// A barn under a thatched roof, with haystacks, sheep, a vegetable patch and a fence.
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

/** A sheep that looks toward `turn`, 0 is to the right. */
function sheep(tool: Tool, x: number, z: number, turn: number) {
  tool.at(x, 0, z, turn, () => {
    for (const dx of [-0.1, 0.1]) {
      for (const dz of [-0.07, 0.07]) tool.box(dx, 0, dz, 0.05, 0.14, 0.05, COLORS.timber);
    }
    tool.blob(0, 0.23, 0, 0.23, 0.17, 0.17, COLORS.wool);
    tool.blob(0.22, 0.31, 0, 0.1, 0.1, 0.09, COLORS.timber);
  });
}

const farmstead = sculpt(tool => {
  tool.at(0, 0, -0.28, 0, () => {
    tool.box(0, 0, 0, 1.46, 0.52, 0.74, COLORS.wood);
    for (const x of [-0.73, -0.38, 0.38, 0.73]) tool.box(x, 0, 0.36, 0.08, 0.52, 0.06, COLORS.timber);
    tool.box(0, 0, 0.37, 0.52, 0.46, 0.05, COLORS.timber);
    for (const x of [-0.125, 0.125]) tool.box(x, 0.04, 0.4, 0.19, 0.38, 0.02, COLORS.plank);
    tool.roof(1.68, 1.46, [[0.52, 0.44], [0.29, 0.92], [0, 1.16]], COLORS.thatch, COLORS.plank);
    tool.box(0, 1.12, 0, 1.72, 0.1, 0.13, COLORS.wood);
  });
  for (const [x, z, size] of [[0.74, 0.42, 1], [0.48, 0.79, 0.74]] as const) {
    tool.round(x, 0, z, 0.24 * size, 0.29 * size, 0.24 * size, 7, COLORS.hay);
    tool.round(x, 0.24 * size, z, 0.34 * size, 0, 0.42 * size, 7, COLORS.hay);
    tool.box(x, 0.58 * size, z, 0.05, 0.2 * size, 0.05, COLORS.timber);
  }
  tool.box(-0.64, 0, 0.5, 0.5, 0.05, 0.54, COLORS.soil);
  for (const x of [-0.78, -0.64, -0.5]) {
    for (const z of [0.34, 0.5, 0.66]) tool.round(x, 0.05, z, 0.09, 0, 0.14, 4, COLORS.leaf);
  }
  sheep(tool, 0, 0.47, 0.3);
  sheep(tool, -0.16, 0.76, 2.9);
  for (let x = -0.66; x <= 0.3; x += 0.235) tool.box(x, 0, 0.94, 0.07, 0.28, 0.07, COLORS.timber);
  tool.box(-0.18, 0.17, 0.94, 1.02, 0.05, 0.04, COLORS.plank);
});

export const farm: Look = {
  shapes: { farmstead },
  parts: () => [{ shape: "farmstead" }],
};
