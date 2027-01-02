// Simple trees and rocks, so that forest and rock can be told apart at a glance. Step 4 replaces this file.
import * as THREE from "three";
import { hexKey, toGround, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import { TILE_RADIUS, topOf } from "./sizes";
import { chance, matte, Triangles, type Point } from "./triangles";

const COLORS = { pine: ["#21542e", "#33611f", "#1b4a2e"], rock: ["#6f6e6c", "#8a867d", "#5c5c60"] };

/** The shape of a boulder, before it is bent out of round. */
const BALL = new THREE.IcosahedronGeometry(1, 0).getAttribute("position");

interface Note {
  hex: Hex;
  color: string;
}

export function createPlaceholders(island: Island, shade: (color: THREE.Color, hex: Hex) => void) {
  const triangles = new Triangles<Note>();
  for (const tile of island.tiles.values()) {
    if (tile.cover === "none") continue;
    triangles.part(hexKey(tile.hex), () => (tile.cover === "forest" ? pines : rocks)(triangles, tile));
  }
  const { mesh, paint } = triangles.mesh(({ hex, color }, out) => {
    out.set(color);
    shade(out, hex);
  }, matte());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, paint };
}

/** Places spread around the middle of a tile, the same on every visit. */
function places({ hex }: Tile, count: number, spread: number) {
  const middle = toGround(hex, TILE_RADIUS);
  return Array.from({ length: count }, (_, i) => {
    const random = (salt: number) => chance(hex.q, hex.r, 10 * i + salt);
    const angle = ((i + 0.6 * random(1)) / count) * 2 * Math.PI + random(0) * 0.3 + chance(hex.q, hex.r) * 6;
    const away = spread * (0.75 + 0.25 * random(2));
    return { x: middle.x + away * Math.cos(angle), z: middle.z + away * Math.sin(angle), random };
  });
}

/** 4 or 5 pines of two cones each, one of them in the middle. Their crowns stay over their own tile. */
function pines(triangles: Triangles<Note>, tile: Tile): void {
  const ground = topOf(tile);
  const count = 3 + Math.floor(chance(tile.hex.q, tile.hex.r, 7) * 2);
  const middle = toGround(tile.hex, TILE_RADIUS);
  // The top of a hill is smaller.
  const spread = tile.height === 2 ? 0.8 : 1.08;
  const trees = [...places(tile, count, spread), { ...middle, random: (salt: number) => chance(tile.hex.r, tile.hex.q, salt) }];
  for (const { x, z, random } of trees) {
    const size = 0.8 + 0.35 * random(3);
    const color = COLORS.pine[Math.floor(random(4) * COLORS.pine.length)]!;
    const note = { hex: tile.hex, color };
    cone(triangles, note, [x, ground, z], 0.56 * size, 1.05 * size, random(5));
    cone(triangles, note, [x, ground + 0.5 * size, z], 0.43 * size, 0.95 * size, random(6));
  }
}

function cone(triangles: Triangles<Note>, note: Note, [x, y, z]: Point, radius: number, height: number, turn: number) {
  const sides = 5;
  const edge = (i: number): Point => {
    const angle = (2 * Math.PI * (i + turn)) / sides;
    return [x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)];
  };
  for (let i = 0; i < sides; i += 1) triangles.add([edge(i + 1), edge(i), [x, y + height, z]], note);
}

/** One large boulder and two small ones. */
function rocks(triangles: Triangles<Note>, tile: Tile): void {
  const ground = topOf(tile);
  places(tile, 3, tile.height === 2 ? 0.6 : 0.75).forEach(({ x, z, random }, i) => {
    const size = i === 0 ? 0.8 : 0.4 + 0.2 * random(3);
    const note = { hex: tile.hex, color: COLORS.rock[i]! };
    const turn = random(4) * 2 * Math.PI;
    const corner = (n: number): Point => {
      const [cx, cy, cz] = [BALL.getX(n), BALL.getY(n), BALL.getZ(n)];
      // The same corner of the ball appears in several faces and must move the same way in all.
      const bump = 0.75 + 0.5 * chance(Math.round(cx * 9), Math.round(cy * 9) + 31 * Math.round(cz * 9), i);
      const flat = size * bump;
      return [
        x + flat * (cx * Math.cos(turn) - cz * Math.sin(turn)),
        ground + size * 0.2 + flat * cy * 0.8,
        z + flat * (cx * Math.sin(turn) + cz * Math.cos(turn)),
      ];
    };
    for (let n = 0; n < BALL.count; n += 3) triangles.add([corner(n), corner(n + 1), corner(n + 2)], note);
  });
}
