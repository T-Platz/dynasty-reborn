// npm run map -- [seed ...]
// Prints islands as text, for a look without 3D.
import { WORLDS } from "../src/data/worlds";
import { hexKey } from "../src/grid/hex";
import { generateIsland } from "../src/island/generate";
import type { Island, Tile } from "../src/island/types";

const LEGEND = "Start: S plain, M hill.  Else: . plain, ^ hill, : beach, T forest, Y forest on a hill, o rock, @ rock on a hill";

function sign(tile: Tile, start: boolean): string {
  if (start) return tile.height === 2 ? "M" : "S";
  if (tile.cover === "forest") return tile.height === 2 ? "Y" : "T";
  if (tile.cover === "rock") return tile.height === 2 ? "@" : "o";
  return [":", ".", "^"][tile.height]!;
}

/** One line per row of tiles. A tile is two signs wide, and every row is shifted by half a tile. */
function map(island: Island): string {
  const start = new Set(island.start.map(hexKey));
  const tiles = [...island.tiles.values()].map(tile => ({ tile, row: tile.hex.r, column: 2 * tile.hex.q + tile.hex.r }));
  const rows = tiles.map(t => t.row);
  const left = Math.min(...tiles.map(t => t.column));
  const lines: string[] = [];
  for (let row = Math.min(...rows); row <= Math.max(...rows); row += 1) {
    const line: string[] = [];
    for (const { tile, column } of tiles.filter(t => t.row === row)) {
      line[column - left] = sign(tile, start.has(hexKey(tile.hex)));
    }
    lines.push("  " + Array.from(line, mark => mark ?? " ").join(""));
  }
  return lines.join("\n");
}

function describe(island: Island): string {
  const tiles = [...island.tiles.values()];
  const count = (is: (tile: Tile) => boolean) => tiles.filter(is).length;
  return [
    `World "${island.world}", seed ${island.seed}: ${tiles.length} tiles,`,
    `${count(t => t.height === 2)} hills, ${count(t => t.height === 0)} beach,`,
    `${count(t => t.cover === "forest")} forest, ${count(t => t.cover === "rock")} rock`,
  ].join(" ");
}

export function run(args: string[]) {
  const seeds = args.length > 0 ? args.map(Number) : [1];
  if (!seeds.every(Number.isInteger)) throw new Error(`A seed is a whole number, not ${args.join(" ")}`);
  const islands = seeds.map(seed => generateIsland(WORLDS[0]!, seed));
  return { text: [...islands.map(island => `${describe(island)}\n\n${map(island)}`), LEGEND].join("\n\n") };
}
