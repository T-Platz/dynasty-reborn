import { describe, expect, it } from "vitest";
import { distance, fromGround, hexKey, neighbors, tilesWithin, toGround } from "./hex";

const middle = { q: 3, r: -2 };

describe("hex tiles", () => {
  it("has six different neighbors, each one step away", () => {
    const around = neighbors(middle);
    expect(new Set(around.map(hexKey)).size).toBe(6);
    expect(around.every(tile => distance(middle, tile) === 1)).toBe(true);
  });

  it("counts the tiles in a range", () => {
    expect(tilesWithin(middle, 0)).toEqual([middle]);
    expect(tilesWithin(middle, 1)).toHaveLength(7);
    expect(tilesWithin(middle, 2)).toHaveLength(19);
    expect(tilesWithin(middle, 3)).toHaveLength(37);
    expect(tilesWithin(middle, 3).every(tile => distance(middle, tile) <= 3)).toBe(true);
  });

  it("measures the same distance in both directions", () => {
    expect(distance({ q: 0, r: 0 }, { q: 2, r: -5 })).toBe(5);
    expect(distance({ q: 2, r: -5 }, { q: 0, r: 0 })).toBe(5);
  });

  it("finds the tile under a point, also near its edges", () => {
    const size = 2;
    const inside = size * 0.86; // just short of the middle of an edge
    for (const tile of tilesWithin({ q: 0, r: 0 }, 4)) {
      const { x, z } = toGround(tile, size);
      expect(fromGround(x, z, size)).toEqual(tile);
      for (let corner = 0; corner < 12; corner += 1) {
        const angle = (corner * Math.PI) / 6;
        expect(fromGround(x + Math.cos(angle) * inside, z + Math.sin(angle) * inside, size)).toEqual(tile);
      }
    }
  });
});
