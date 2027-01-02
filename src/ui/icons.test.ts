import { describe, expect, it } from "vitest";
import { ICONS } from "./icons";

describe("icons", () => {
  it("offer every file by its name", () => {
    const files = Object.keys(import.meta.glob("./icons/*.svg")).map(path => path.slice("./icons/".length, -".svg".length));
    expect(Object.keys(ICONS).sort()).toEqual(files.sort());
  });

  it("have no ids, which would clash between two icons on one page", () => {
    for (const [name, svg] of Object.entries(ICONS)) expect(svg, name).not.toMatch(/\sid=|url\(#/);
  });
});
