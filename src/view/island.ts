// The island in 3D: one mesh for the tiles, one for the water and one for the placeholder trees and rocks.
import * as THREE from "three";
import { hexKey, neighbors, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import { createPlaceholders } from "./placeholders";
import { tileShape, type Ground } from "./shape";
import { BEVEL } from "./sizes";
import { chance, matte, Triangles, type Point } from "./triangles";
import { createWater } from "./water";

/** The tops of the tiles. With tone mapping and this light, every color comes out lighter than it is written here. */
const GROUND = {
  coast: "#c9ab68",
  plain: "#64a12b",
  hill: "#7eb040",
  forest: "#3c6a2c",
  rock: "#7b7972",
};
/** What goes down from a tile to its lower neighbor: walls of coast and plain, the slopes of a hill. */
const SIDES = ["#b99a62", "#98724c", "#a38250"];
/** Unclaimed land keeps this much of its color, and moves this far toward white. */
const FADED = { color: 0.66, white: 0.11 };
/** The edge of claimed land where unclaimed land begins. */
const BORDER = "#f3dc97";
/** The share of a hill's slope that counts as its rim. */
const LIP = 0.16;

const between = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];

interface Note {
  tile: Tile;
  /** The flat top, the rim around it, or what goes down from there. */
  part: "top" | "edge" | "side";
  /** For an edge: the tile beyond it, by `hexKey`. */
  next?: string;
}

export interface IslandView {
  group: THREE.Group;
  /** Shows these tiles as the town's own land. Only colors change. Tiles that are not on the island are ignored. */
  showLand(claimed: Hex[]): void;
  /** Frees the memory on the graphics card. */
  dispose(): void;
}

export function createIsland(island: Island): IslandView {
  let land = new Set(island.start.map(hexKey));
  const hsl = { h: 0, s: 0, l: 0 };
  const fade = (color: THREE.Color, hex: Hex) => {
    if (land.has(hexKey(hex))) return;
    color.getHSL(hsl, THREE.SRGBColorSpace);
    color.setHSL(hsl.h, hsl.s * FADED.color, hsl.l + (1 - hsl.l) * FADED.white, THREE.SRGBColorSpace);
  };

  const triangles = new Triangles<Note>();
  for (const tile of island.tiles.values()) triangles.part(hexKey(tile.hex), () => addTile(triangles, island, tile));
  const ground = triangles.mesh(({ tile, part, next }, color) => {
    const kind = tile.cover !== "none" ? tile.cover : (["coast", "plain", "hill"] as const)[tile.height];
    color.set(part === "side" ? SIDES[tile.height]! : GROUND[kind]);
    // Forest and rock look different up on a hill, even where no slope shows.
    if (part !== "side" && tile.height === 2 && tile.cover !== "none") color.offsetHSL(-0.03, 0, 0.07);
    // Every tile has its own slightly different shade, so that large areas look alive.
    const shade = chance(tile.hex.q, tile.hex.r);
    color.offsetHSL((chance(tile.hex.q, tile.hex.r, 1) - 0.5) * 0.02, 0, (shade - 0.5) * 0.06);
    if (part === "edge") color.multiplyScalar(0.9);
    const own = land.has(hexKey(tile.hex));
    if (own && part === "edge" && next !== undefined && island.tiles.has(next) && !land.has(next)) color.set(BORDER);
    else fade(color, tile.hex);
  }, matte());
  ground.mesh.receiveShadow = true;

  const decor = createPlaceholders(island, fade);
  const water = createWater(island);

  ground.mesh.name = "land";
  water.name = "water";
  decor.mesh.name = "decor";
  const group = new THREE.Group();
  group.add(ground.mesh, water, decor.mesh);

  return {
    group,
    showLand(claimed) {
      const next = new Set(claimed.map(hexKey).filter(key => island.tiles.has(key)));
      const changed = [...land, ...next].filter(key => land.has(key) !== next.has(key));
      land = next;
      // The rim of a tile depends on its neighbors too.
      const around = changed.flatMap(key => neighbors(island.tiles.get(key)!.hex).map(hexKey));
      ground.paint(new Set([...changed, ...around]));
      decor.paint(changed);
    },
    dispose() {
      for (const mesh of [ground.mesh, water, decor.mesh]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

/** The flat top, the beveled edge around it, and what goes down to lower neighbors and the sea. */
function addTile(triangles: Triangles<Note>, island: Island, tile: Tile): void {
  const { middle, top, hill, edges, corners } = tileShape(island, tile);
  const around = (i: number) => edges[(i + 6) % 6]!;
  const point = ({ x, z }: Ground, y: number): Point => [x, y, z];

  edges.forEach(({ next, lower, foot }, i) => {
    const [a, b] = [corners[i]!, corners[(i + 5) % 6]!];
    triangles.add([point(middle, top), b.inner, a.inner], { tile, part: "top" });
    if (hill && lower) {
      // A slope begins with a narrow lip, so that the rim of claimed land goes on over it.
      const [footA, footB] = [point(a.outer, foot), point(b.outer, foot)];
      const [lipA, lipB] = [between(a.inner, footA, LIP), between(b.inner, footB, LIP)];
      triangles.add([lipA, a.inner, b.inner, lipB], { tile, part: "edge", next });
      triangles.add([lipA, lipB, footB, footA], { tile, part: "side" });
      // Where a groove between two hill tiles runs out, a notch leads down into it.
      if (a.tip !== a.inner) {
        triangles.add([lipA, a.tip, a.inner], { tile, part: "edge", next });
        triangles.add([lipA, footA, a.tip], { tile, part: "side" });
      }
      if (b.tip !== b.inner) {
        triangles.add([lipB, b.inner, b.tip], { tile, part: "edge", next });
        triangles.add([lipB, b.tip, footB], { tile, part: "side" });
      }
      return;
    }
    triangles.add([a.inner, b.inner, b.tip, a.tip], { tile, part: "edge", next });
    if (!lower) return;
    // Where the wall of the tile beside this one ends higher up, this wall takes a corner there too.
    const meets = (corner: typeof a, y: number) => (y > foot && y < top - BEVEL ? [point(corner.outer, y)] : []);
    const first = meets(a, around(i + 1).foot);
    const wall = [...first, a.tip, b.tip, ...meets(b, around(i - 1).foot), point(b.outer, foot), point(a.outer, foot)];
    triangles.add(wall, { tile, part: "side" });
  });

  // Two slopes of a tile that end at different heights leave a gap at their corner.
  corners.forEach(({ outer, tip }, k) => {
    const [one, two] = [around(k), around(k + 1)];
    if (!hill || !one.lower || !two.lower || one.foot === two.foot) return;
    const high = point(outer, Math.max(one.foot, two.foot));
    const low = point(outer, Math.min(one.foot, two.foot));
    const [lipHigh, lipLow] = [between(tip, high, LIP), between(tip, low, LIP)];
    // Its front looks toward the higher of the two.
    const rest = [high, low, lipLow, tip];
    triangles.add([lipHigh, ...(one.foot > two.foot ? rest : rest.reverse())], { tile, part: "side" });
  });
}
