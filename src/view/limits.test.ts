import { describe, expect, it } from "vitest";
import { createLimits } from "./limits";

const NONE = { x: 0, z: 0 };
const REACH = { x: 1, z: 1 };
/** Open to the right, with a bay 8 wide. */
const bay = [
  ...Array.from({ length: 11 }, (_, i) => ({ x: i, z: 0 })),
  ...Array.from({ length: 11 }, (_, i) => ({ x: i, z: 8 })),
  ...Array.from({ length: 9 }, (_, i) => ({ x: 0, z: i })),
];

describe("the outline", () => {
  const { within } = createLimits(bay);

  it("closes the bay and holds back what is outside", () => {
    expect(within({ x: 8, z: 4 }, NONE)).toEqual({ x: 8, z: 4 });
    expect(within({ x: 13, z: 4 }, NONE)).toEqual({ x: 10, z: 4 });
    expect(within({ x: 13, z: -2 }, NONE)).toEqual({ x: 10, z: 0 });
  });

  it("gets smaller by the inset, down to the middle", () => {
    expect(within({ x: 13, z: 4 }, { x: 2, z: 1 })).toEqual({ x: 8, z: 4 });
    expect(within({ x: 13, z: -2 }, { x: 99, z: 99 })).toEqual({ x: 5, z: 4 });
  });
});

it("rests near land, also in a bay", () => {
  const { rest } = createLimits(bay);
  expect(rest({ x: 3.5, z: 0.5 }, NONE, REACH)).toEqual({ x: 3.5, z: 0.5 });
  const { x, z } = rest({ x: 7, z: 3 }, NONE, REACH);
  expect([x, z]).toEqual([7, 1]);
  expect(rest({ x, z }, NONE, REACH)).toEqual({ x, z });
});

it("works with an island of one tile", () => {
  expect(createLimits([{ x: 2, z: 3 }]).rest({ x: 9, z: 9 }, NONE, REACH)).toEqual({ x: 2, z: 3 });
});
