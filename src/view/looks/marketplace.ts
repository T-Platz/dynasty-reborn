// A paved square with three stalls under striped awnings around a well.
import { COLORS, sculpt, type Tool } from "./shapes";
import type { Look } from "./types";

function stall(tool: Tool, x: number, z: number, turn: number, color: string, wares: string[]) {
  tool.at(x, 0, z, turn, () => {
    tool.box(0, 0, 0.06, 0.62, 0.32, 0.26, COLORS.wood);
    wares.forEach((ware, i) => tool.blob((i - 1) * 0.19, 0.36, 0.08, 0.09, 0.08, 0.09, ware));
    for (const side of [-0.31, 0.31]) {
      tool.box(side, 0, -0.2, 0.05, 0.9, 0.05, COLORS.timber);
      tool.box(side, 0, 0.2, 0.05, 0.68, 0.05, COLORS.timber);
    }
    // The awning in five stripes, higher at the back, with a flap at the front.
    for (let i = 0; i < 5; i += 1) {
      const [l, r] = [-0.4 + i * 0.16, -0.4 + (i + 1) * 0.16];
      const stripe = i % 2 === 0 ? color : COLORS.cloth;
      tool.face([[l, 0.66, 0.3], [r, 0.66, 0.3], [r, 0.96, -0.28], [l, 0.96, -0.28]], stripe);
      tool.face([[l, 0.56, 0.3], [r, 0.56, 0.3], [r, 0.66, 0.3], [l, 0.66, 0.3]], stripe);
    }
  });
}

const square = sculpt(tool => {
  tool.round(0, 0, 0, 1.2, 1.17, 0.04, 6, COLORS.paving);
  stall(tool, -0.54, -0.44, 0.35, COLORS.red, [COLORS.bread, COLORS.crust, COLORS.bread]);
  stall(tool, 0.54, -0.44, -0.35, COLORS.blue, [COLORS.leaf, COLORS.red, COLORS.leaf]);
  stall(tool, -0.36, 0.5, 0.15, COLORS.yellow, [COLORS.red, COLORS.yellow, COLORS.leaf]);
  // The well.
  tool.round(0.52, 0, 0.4, 0.27, 0.27, 0.27, 8, COLORS.stone, COLORS.darkStone);
  tool.round(0.52, 0.27, 0.4, 0.19, 0.19, 0.02, 8, COLORS.water);
  for (const x of [0.29, 0.75]) tool.box(x, 0.2, 0.4, 0.06, 0.5, 0.06, COLORS.timber);
  tool.at(0.52, 0, 0.4, 0, () => tool.roof(0.62, 0.52, [[0.2, 0.66], [0, 0.86]], COLORS.roof, COLORS.wood));
});

export const marketplace: Look = {
  shapes: { square },
  parts: () => [{ shape: "square" }],
};
