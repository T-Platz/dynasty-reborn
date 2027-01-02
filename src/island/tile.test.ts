import { expect, test } from "vitest";
import { buildable } from "./tile";

const hex = { q: 0, r: 0 };

test("only plains and hills without cover can be built on", () => {
  expect(buildable({ hex, height: 1, cover: "none" })).toBe(true);
  expect(buildable({ hex, height: 2, cover: "none" })).toBe(true);
  expect(buildable({ hex, height: 0, cover: "none" })).toBe(false);
  expect(buildable({ hex, height: 1, cover: "forest" })).toBe(false);
  expect(buildable({ hex, height: 2, cover: "rock" })).toBe(false);
  expect(buildable(undefined)).toBe(false);
});
