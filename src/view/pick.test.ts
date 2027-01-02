import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { WORLDS } from "../data/worlds";
import { distance, fromGround, hexKey, neighbors, type Hex } from "../grid/hex";
import { generateIsland } from "../island/generate";
import type { Island } from "../island/types";
import { createCamera, type IslandCamera } from "./camera";
import { createIsland } from "./island";
import { createPicker, type Standing } from "./pick";
import { FLAT_RADIUS, TILE_RADIUS, TILE_WIDTH, topOf } from "./sizes";

const islands = Array.from({ length: 20 }, (_, seed) => generateIsland(WORLDS[0]!, seed));
const SCREEN = { clientWidth: 402, clientHeight: 874 };
const MIDDLE = { x: 201, y: 437 };
/** Tiles across: as close as it gets, in between, and as far as it gets. */
const ZOOMS = [4, 8, 14];

/** The camera of the game on an island, as the game wires it. */
function setup(island: Island, standing?: Standing) {
  const three = new THREE.PerspectiveCamera();
  let camera!: IslandCamera;
  const picker = createPicker(island, () => camera, standing);
  camera = createCamera({ camera: three, screen: SCREEN, tileWidth: TILE_WIDTH, land: picker.land, heightAt: picker.heightAt });
  camera.lessMotion = true;
  camera.update(0);

  function zoom(tiles: number) {
    camera.handle({ kind: "down" });
    camera.handle({ kind: "zoom", at: MIDDLE, factor: camera.tilesAcross / tiles });
    camera.handle({ kind: "up", at: MIDDLE, speed: { x: 0, y: 0 } });
    camera.update(0.01);
  }
  /** Looks at a tile, which then stands `below` screen depths lower than the middle, as far as the edge allows. */
  function lookAt(hex: Hex, below = 0) {
    const spot = picker.spotOf(hex);
    camera.moveTo({ ...spot, z: spot.z - below * camera.tilesAcross * TILE_WIDTH });
    camera.update(0.01);
  }
  return { three, camera, picker, zoom, lookAt };
}

describe("from a finger to a tile", () => {
  it("leads back from the middle of every tile and from six points near its edge, at three zoom levels", () => {
    const wrong: string[] = [];
    // The six points lie toward the sides, as far out as every tile is flat.
    const around = [0, 60, 120, 180, 240, 300].map(degrees => (degrees * Math.PI) / 180);
    for (const island of islands) {
      const { camera, picker, zoom, lookAt } = setup(island);
      for (const tiles of ZOOMS) {
        zoom(tiles);
        let n = 0;
        for (const tile of island.tiles.values()) {
          // In the middle of the screen, high up where one looks flatter, and low down.
          lookAt(tile.hex, [0, -0.6, 0.6][n++ % 3]);
          const middle = picker.spotOf(tile.hex);
          const points = [middle, ...around.map(a => ({
            ...middle, x: middle.x + FLAT_RADIUS * Math.cos(a), z: middle.z + FLAT_RADIUS * Math.sin(a),
          }))];
          points.forEach((point, i) => {
            const { x, y } = camera.screenOf(point);
            const hex = picker.tileAt(x, y);
            if (!hex || hexKey(hex) !== hexKey(tile.hex)) wrong.push(`seed ${island.seed}, ${tiles} across, ${hexKey(tile.hex)}, point ${i}`);
          });
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("names the tile that a ray through the real mesh hits, bevels, walls and slopes included", () => {
    // All 20 islands with 5,000 points each differ in 1 of 100,000: a wall seen edge-on, moved by rounding in the mesh.
    const caster = new THREE.Raycaster();
    let points = 0;
    let differ = 0;
    let wrongHeight = 0;
    for (const island of islands.slice(0, 4)) {
      const { three, camera, picker, zoom, lookAt } = setup(island);
      const meshes = createIsland(island).group.children.filter(mesh => mesh.name !== "decor");
      const tiles = [...island.tiles.values()];
      let seed = island.seed + 1;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 500; i += 1) {
        if (i % 50 === 0) {
          zoom(ZOOMS[(i / 50) % 3]!);
          lookAt(tiles[Math.floor(random() * tiles.length)]!.hex);
        }
        const x = random() * SCREEN.clientWidth;
        const y = random() * SCREEN.clientHeight;
        caster.setFromCamera(new THREE.Vector2((x / SCREEN.clientWidth) * 2 - 1, 1 - (y / SCREEN.clientHeight) * 2), three);
        const [hit] = caster.intersectObjects(meshes, false);
        let real: string | null = null;
        if (hit?.object.name === "land") {
          // A little way into the tile, because a wall stands right on the border.
          const into = hit.face!.normal;
          real = hexKey(fromGround(hit.point.x - into.x * 0.001, hit.point.z - into.z * 0.001, TILE_RADIUS));
        }
        const got = picker.tileAt(x, y);
        points += 1;
        if ((got && hexKey(got)) !== real) differ += 1;
        else if (real !== null && Math.abs(picker.heightAt(x, y) - hit!.point.y) > 0.01) wrongHeight += 1;
        // The camera gets the height of the spot, so that it stays under the finger.
        const spot = camera.pointAt(x, y, picker.heightAt(x, y));
        if (got) expect(Math.hypot(spot.x - picker.spotOf(got).x, spot.z - picker.spotOf(got).z)).toBeLessThan(TILE_RADIUS + 0.001);
      }
    }
    expect(points).toBe(2000);
    expect(differ).toBeLessThanOrEqual(2);
    expect(wrongHeight).toBeLessThanOrEqual(2);
  });

  it("gives a hill what it hides of the tile behind it", () => {
    const island = islands[1]!;
    const { camera, picker, lookAt } = setup(island);
    const behind = [...island.tiles.values()].flatMap(tile => {
      // The neighbor to the south-east stands in front.
      const front = island.tiles.get(hexKey({ q: tile.hex.q, r: tile.hex.r + 1 }));
      return front?.height === 2 && tile.height === 0 ? [{ tile, front }] : [];
    });
    expect(behind.length).toBeGreaterThan(0);
    const { tile, front } = behind[0]!;
    lookAt(tile.hex);
    const middle = picker.spotOf(tile.hex);
    // Close to the side that they share, seen from above still the low tile.
    const toward = picker.spotOf(front.hex);
    const point = { x: middle.x + (toward.x - middle.x) * 0.45, y: topOf(tile), z: middle.z + (toward.z - middle.z) * 0.45 };
    const { x, y } = camera.screenOf(point);
    expect(picker.tileAt(x, y)).toEqual(front.hex);
  });

  it("finds nothing on the sea, and knows where every tile is", () => {
    const { camera, picker, zoom } = setup(islands[0]!);
    zoom(14);
    expect(picker.tileAt(2, 2)).toBeNull();
    expect(picker.heightAt(2, 2)).toBe(0);
    const hex = islands[0]!.start[0]!;
    expect(picker.screenOf(hex)).toEqual(camera.screenOf(picker.spotOf(hex)));
    expect(picker.spotOf({ q: 99, r: 0 }).y).toBe(0);
  });
});

describe("what stands on a tile", () => {
  /** A made-up building of this size on these tiles, nothing elsewhere. */
  const on = (hexes: Hex[], height: number, radius: number): Standing => hex =>
    hexes.some(other => hexKey(other) === hexKey(hex)) ? { height, radius } : null;

  it("is named where a ray meets it first, as with cylinders in the mesh", () => {
    const island = islands[1]!;
    const built = [...island.tiles.values()].filter((_, i) => i % 3 === 0).map(tile => tile.hex);
    const size = ({ q, r }: Hex) => ({ height: 1 + ((q * 7 + r * 3) & 3) * 0.7, radius: 0.6 + ((q + r) & 1) * 0.5 });
    const standing: Standing = hex => (built.some(other => hexKey(other) === hexKey(hex)) ? size(hex) : null);
    const { three, camera, picker, zoom, lookAt } = setup(island, standing);
    const ground = createPicker(island, () => camera);
    const meshes = createIsland(island).group.children.filter(mesh => mesh.name !== "decor");
    for (const hex of built) {
      const { height, radius } = size(hex);
      const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 64));
      const { x, y, z } = picker.spotOf(hex);
      cylinder.position.set(x, y + height / 2, z);
      cylinder.name = hexKey(hex);
      cylinder.updateMatrixWorld();
      meshes.push(cylinder);
    }

    const caster = new THREE.Raycaster();
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let differ = 0;
    let buildings = 0;
    for (let i = 0; i < 600; i += 1) {
      if (i % 50 === 0) {
        zoom(ZOOMS[(i / 50) % 3]!);
        lookAt(built[Math.floor(random() * built.length)]!);
      }
      const x = random() * SCREEN.clientWidth;
      const y = random() * SCREEN.clientHeight;
      caster.setFromCamera(new THREE.Vector2((x / SCREEN.clientWidth) * 2 - 1, 1 - (y / SCREEN.clientHeight) * 2), three);
      const [hit] = caster.intersectObjects(meshes, false);
      let real: string | null = null;
      if (hit?.object.name === "land") {
        const into = hit.face!.normal;
        real = hexKey(fromGround(hit.point.x - into.x * 0.001, hit.point.z - into.z * 0.001, TILE_RADIUS));
      } else if (hit && hit.object.name !== "water") {
        real = hit.object.name;
        buildings += 1;
      }
      const got = picker.tileAt(x, y);
      if ((got && hexKey(got)) !== real) differ += 1;
      expect(picker.heightAt(x, y), "the camera gets the ground").toBe(ground.heightAt(x, y));
    }
    expect(buildings).toBeGreaterThan(50);
    expect(differ).toBeLessThanOrEqual(1);
  });

  it("reaches two rings back from a hill, and out over the sea", () => {
    const island = islands[1]!;
    const tiles = [...island.tiles.values()];
    const hill = tiles.find(tile => tile.height === 2 && neighbors(tile.hex).every(next => island.tiles.has(hexKey(next))))!;
    // Open sea to the north of it.
    const coast = tiles.find(({ hex }) => [[0, -1], [1, -1], [1, -2], [0, -2], [2, -2]]
      .every(([q, r]) => !island.tiles.has(hexKey({ q: hex.q + q!, r: hex.r + r! }))))!;
    for (const [tile, rings] of [[hill, 2], [coast, undefined]] as const) {
      const { camera, picker, lookAt } = setup(island, on([tile.hex], 3, 1.1));
      const ground = createPicker(island, () => camera);
      lookAt(tile.hex);
      const { x, y, z } = picker.spotOf(tile.hex);
      // The far rim of its roof.
      const roof = camera.screenOf({ x, y: y + 2.99, z: z - 1.05 });
      expect(picker.tileAt(roof.x, roof.y)).toEqual(tile.hex);
      const behind = ground.tileAt(roof.x, roof.y);
      if (rings === undefined) expect(behind).toBeNull();
      else expect(distance(behind!, tile.hex)).toBe(rings);
      const beside = camera.screenOf({ x: x + 1.4, y, z });
      expect(picker.tileAt(beside.x, beside.y)).toEqual(ground.tileAt(beside.x, beside.y));
    }
  });
});
