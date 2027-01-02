import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { DIRECTIONS, hexKey, tilesWithin, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import { claimable, claimableTiles, fits, fittingTiles } from "./placement";
import type { Run } from "./types";

const SIGNS: Record<string, Pick<Tile, "height" | "cover">> = {
  "~": { height: 0, cover: "none" }, // coast
  ".": { height: 1, cover: "none" }, // plain
  "^": { height: 2, cover: "none" }, // hill
  T: { height: 1, cover: "forest" },
  R: { height: 2, cover: "rock" },
};

/** One line per r, one sign per q, and "-" is sea. Each line is drawn half a tile further right, as the tiles lie. */
function draw(text: string): Island {
  const tiles = new Map<string, Tile>();
  text.trim().split("\n").forEach((line, r) => {
    line.trim().split(/\s+/).forEach((sign, q) => {
      const ground = SIGNS[sign];
      if (ground) tiles.set(hexKey({ q, r }), { hex: { q, r }, ...ground });
    });
  });
  return { world: "test", seed: 1, tiles, start: [] };
}

const island = draw(`
  . . . . ~
   . . . ^ T
    . . ^ - R
     . . . . .
`);

const at = (q: number, r: number): Hex => ({ q, r });
const everywhere = [...island.tiles.values()].map(tile => tile.hex);

/** A town on the drawn island. Its buildings get the ids 1, 2, ... */
function town(land: Hex[], ...buildings: [BuildingType, Hex][]): Run {
  return {
    world: "test",
    seed: 1,
    seconds: 0,
    gold: 0,
    store: { wheat: 0, flour: 0, bread: 0 },
    land,
    buildings: buildings.map(([type, hex], i) => ({ id: i + 1, type, hex, level: 1, yard: 0, boost: 0 })),
    nextId: buildings.length + 1,
  };
}

// The buildings for each kind of rule come from the data, so that the tests follow it.
const types = Object.keys(BUILDINGS) as BuildingType[];
const onGround = (ground: "plain" | "hill") =>
  types.find(type => {
    const rule = BUILDINGS[type].rule;
    return rule !== undefined && "on" in rule && rule.on === ground;
  })!;
const onPlain = onGround("plain");
const onHill = onGround("hill");
const anywhere = types.find(type => !BUILDINGS[type].rule)!;
const toucher = types.find(type => "touches" in (BUILDINGS[type].rule ?? {}))!;
const touched = (BUILDINGS[toucher].rule as { touches: BuildingType }).touches;

const yes = { ok: true };
const no = (why: string) => ({ ok: false, why });
const keys = (hexes: Hex[]) => hexes.map(hexKey).sort();

describe("fits", () => {
  it("allows a building without a rule on every claimed and free plain or hill", () => {
    expect(fits(island, town(everywhere), anywhere, at(0, 0))).toEqual(yes);
    expect(fits(island, town(everywhere), anywhere, at(3, 1))).toEqual(yes);
  });

  it("refuses sea, coast, forest and rock, even when claimed", () => {
    const run = town([...everywhere, at(3, 2), at(9, 9)]);
    for (const hex of [at(3, 2), at(9, 9), at(4, 0), at(4, 1), at(4, 2)]) {
      expect(fits(island, run, anywhere, hex), hexKey(hex)).toEqual(no("notBuildable"));
    }
  });

  it("refuses a tile that is not claimed", () => {
    expect(fits(island, town([at(0, 0)]), anywhere, at(1, 0))).toEqual(no("notClaimed"));
  });

  it("refuses a tile with a building on it", () => {
    expect(fits(island, town(everywhere, [anywhere, at(1, 0)]), anywhere, at(1, 0))).toEqual(no("occupied"));
  });

  it("refuses the wrong ground", () => {
    const run = town(everywhere);
    expect(fits(island, run, onPlain, at(0, 0))).toEqual(yes);
    expect(fits(island, run, onPlain, at(3, 1))).toEqual(no("wrongGround"));
    expect(fits(island, run, onHill, at(3, 1))).toEqual(yes);
    expect(fits(island, run, onHill, at(0, 0))).toEqual(no("wrongGround"));
  });

  it("wants the neighbor on one of the six touching tiles", () => {
    const middle = at(1, 1);
    for (const { q, r } of DIRECTIONS) {
      const run = town(everywhere, [touched, at(middle.q + q, middle.r + r)]);
      expect(fits(island, run, toucher, middle), `${q},${r}`).toEqual(yes);
    }
  });

  it("refuses a tile without the neighbor", () => {
    const missing = no("missingNeighbor");
    expect(fits(island, town(everywhere), toucher, at(1, 1))).toEqual(missing);
    expect(fits(island, town(everywhere, [touched, at(3, 1)]), toucher, at(1, 1))).toEqual(missing); // two tiles away
    expect(fits(island, town(everywhere, [anywhere, at(2, 1)]), toucher, at(1, 1))).toEqual(missing); // another type
  });

  it("names the first reason that speaks against it", () => {
    const empty = town([]);
    expect(fits(island, empty, onHill, at(4, 0))).toEqual(no("notBuildable"));
    expect(fits(island, empty, onHill, at(0, 0))).toEqual(no("notClaimed"));
    expect(fits(island, empty, toucher, at(0, 0))).toEqual(no("notClaimed"));
    const full = town(everywhere, [anywhere, at(0, 0)]);
    expect(fits(island, full, onHill, at(0, 0))).toEqual(no("occupied"));
    expect(fits(island, full, toucher, at(0, 0))).toEqual(no("occupied"));
    expect(fits(island, town([], [anywhere, at(0, 0)]), anywhere, at(0, 0))).toEqual(no("notClaimed"));
  });
});

describe("moving", () => {
  it("counts the building's own tile as free", () => {
    const run = town(everywhere, [anywhere, at(1, 0)]);
    expect(fits(island, run, anywhere, at(1, 0), 1)).toEqual(yes);
    expect(fits(island, run, anywhere, at(2, 0), 1)).toEqual(yes);
    expect(keys(fittingTiles(island, run, anywhere, 1))).toContain(hexKey(at(1, 0)));
    expect(keys(fittingTiles(island, run, anywhere))).not.toContain(hexKey(at(1, 0)));
  });

  it("does not count the tile of another building as free", () => {
    const run = town(everywhere, [anywhere, at(1, 0)], [anywhere, at(2, 0)]);
    expect(fits(island, run, anywhere, at(2, 0), 1)).toEqual(no("occupied"));
  });

  it("follows the same rules", () => {
    const run = town([at(0, 0), at(3, 1)], [onPlain, at(0, 0)]);
    expect(fits(island, run, onPlain, at(3, 1), 1)).toEqual(no("wrongGround"));
    expect(fits(island, run, onPlain, at(1, 0), 1)).toEqual(no("notClaimed"));
    expect(fits(island, run, onPlain, at(4, 0), 1)).toEqual(no("notBuildable"));
  });

  it("wants the neighbor at the new place", () => {
    const run = town(everywhere, [toucher, at(1, 0)], [touched, at(0, 0)]);
    expect(fits(island, run, toucher, at(0, 1), 1)).toEqual(yes);
    expect(fits(island, run, toucher, at(2, 0), 1)).toEqual(no("missingNeighbor"));
  });

  it("lets a building leave those that need it", () => {
    const run = town(everywhere, [toucher, at(1, 0)], [touched, at(0, 0)]);
    expect(fits(island, run, touched, at(3, 3), 2)).toEqual(yes);
  });
});

describe("fittingTiles", () => {
  it("lists the free claimed plains or hills that the rule allows", () => {
    const land = [at(0, 0), at(1, 0), at(3, 1), at(4, 0), at(0, 3)];
    const run = town(land, [touched, at(0, 0)]);
    expect(keys(fittingTiles(island, run, anywhere))).toEqual(keys([at(1, 0), at(3, 1), at(0, 3)]));
    expect(keys(fittingTiles(island, run, onPlain))).toEqual(keys([at(1, 0), at(0, 3)]));
    expect(keys(fittingTiles(island, run, onHill))).toEqual(keys([at(3, 1)]));
    expect(keys(fittingTiles(island, run, toucher))).toEqual(keys([at(1, 0)]));
  });

  it("agrees with fits on every tile and for every building", () => {
    const run = town(everywhere.filter(hex => hex.q !== 2), [touched, at(1, 1)], [anywhere, at(0, 3)]);
    for (const type of types) {
      const fitting = everywhere.filter(hex => fits(island, run, type, hex).ok);
      expect(keys(fittingTiles(island, run, type)), type).toEqual(keys(fitting));
    }
  });
});

describe("claimable", () => {
  const land = [at(2, 0), at(3, 0)];
  const run = town(land);

  it("allows a plain or hill that touches the land", () => {
    expect(claimable(island, run, at(1, 0))).toEqual(yes);
    expect(claimable(island, run, at(2, 1))).toEqual(yes);
    expect(claimable(island, run, at(3, 1))).toEqual(yes);
  });

  it("refuses sea, coast, forest and rock next to the land", () => {
    expect(claimable(island, run, at(4, 0))).toEqual(no("notBuildable"));
    expect(claimable(island, town([at(3, 1)]), at(4, 1))).toEqual(no("notBuildable"));
    expect(claimable(island, town([at(3, 1)]), at(3, 2))).toEqual(no("notBuildable"));
    expect(claimable(island, town([at(4, 3)]), at(4, 2))).toEqual(no("notBuildable"));
  });

  it("refuses land that is already claimed", () => {
    expect(claimable(island, run, at(2, 0))).toEqual(no("alreadyClaimed"));
    expect(claimable(island, town([at(0, 0)]), at(0, 0))).toEqual(no("alreadyClaimed"));
  });

  it("refuses a tile that does not touch the land", () => {
    expect(claimable(island, run, at(0, 0))).toEqual(no("notNextToLand"));
    expect(claimable(island, town([]), at(0, 0))).toEqual(no("notNextToLand"));
  });

  it("names the first reason that speaks against it", () => {
    expect(claimable(island, town([at(4, 0)]), at(4, 0))).toEqual(no("notBuildable")); // claimed coast
    expect(claimable(island, town([]), at(4, 2))).toEqual(no("notBuildable")); // rock far away
  });

  it("lists every tile that can be claimed", () => {
    const expected = [at(1, 0), at(1, 1), at(2, 1), at(3, 1)];
    expect(keys(claimableTiles(island, run))).toEqual(keys(expected));
    for (const hex of everywhere) {
      expect(claimable(island, run, hex).ok, hexKey(hex)).toBe(keys(expected).includes(hexKey(hex)));
    }
  });
});

describe("speed", () => {
  it("lists a large town in under 2 milliseconds", () => {
    const hexes = tilesWithin(at(0, 0), 9).slice(0, 250);
    const tiles = new Map(hexes.map(hex => [hexKey(hex), { hex, height: 1, cover: "none" } as Tile]));
    const large: Island = { world: "test", seed: 1, tiles, start: [] };
    const buildings = hexes.slice(0, 200).map((hex): [BuildingType, Hex] => [touched, hex]);
    const run = town(hexes.slice(0, 220), ...buildings);
    // The fastest of some runs, so that a busy machine does not fail the test.
    const fastest = (list: () => Hex[]) =>
      Math.min(...Array.from({ length: 20 }, () => {
        const start = performance.now();
        list();
        return performance.now() - start;
      }));
    expect(fastest(() => fittingTiles(large, run, toucher))).toBeLessThan(2);
    expect(fastest(() => claimableTiles(large, run))).toBeLessThan(2);
  });
});
