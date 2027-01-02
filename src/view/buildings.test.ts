import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { MILESTONES } from "../data/rules";
import { WORLDS } from "../data/worlds";
import type { Building } from "../economy/types";
import { DIRECTIONS, distance, hexKey, neighbors, toGround, type Hex } from "../grid/hex";
import { generateIsland } from "../island/generate";
import type { Tile } from "../island/types";
import { createBuildings, LOOKS } from "./buildings";
import { createIsland } from "./island";
import { BEVEL, FLAT_RADIUS, TILE_RADIUS, topOf } from "./sizes";

const island = generateIsland(WORLDS[0]!, 1);
const tiles = [...island.tiles.values()];
const plains = tiles.filter(tile => tile.height === 1).map(tile => tile.hex);
const types = Object.keys(BUILDINGS) as BuildingType[];
const NEVER = new THREE.Box3();

const building = (id: number, type: BuildingType, hex: Hex, level = 1): Building => ({ id, type, hex, level, yard: 0, boost: 0 });

type View = ReturnType<typeof createBuildings>;
const meshes = (view: View) =>
  view.group.children.filter((child): child is THREE.InstancedMesh => child instanceof THREE.InstancedMesh && child.visible);
const ghosts = (view: View) => view.group.children.find(child => !(child instanceof THREE.InstancedMesh))!.children as THREE.Mesh[];
const sails = LOOKS.mill.shapes.sails!;
const LEVEL = [true, true, true, true, true, true];

function matrices(mesh: THREE.InstancedMesh): string[] {
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return matrix.elements.map(value => value.toFixed(3)).join();
  }).sort();
}

/** What there is to see, by shape. Of the sails only how many, since each mill keeps its own angle. */
const picture = (view: View) =>
  Object.fromEntries(meshes(view).map(mesh => [mesh.geometry.uuid, mesh.geometry === sails ? mesh.count : matrices(mesh)]));

const copies = (view: View, type: BuildingType, shape: string) =>
  meshes(view).find(mesh => mesh.geometry === LOOKS[type].shapes[shape])?.count ?? 0;

/** The scale of the first copy of a shape, upward. */
function height(view: View, type: BuildingType, shape: string): number {
  const matrix = new THREE.Matrix4();
  meshes(view).find(mesh => mesh.geometry === LOOKS[type].shapes[shape])!.getMatrixAt(0, matrix);
  return new THREE.Vector3().setFromMatrixColumn(matrix, 1).length();
}

const fresh = (town: Building[]) => {
  const view = createBuildings(island);
  view.show(town);
  return view;
};

describe("buildings in 3D", () => {
  const town = types.map((type, i) => building(i + 1, type, plains[i * 5]!));

  it("shows every building where it stands, on its ground", () => {
    for (const one of town) {
      const view = fresh([one]);
      const box = new THREE.Box3();
      for (const mesh of meshes(view)) {
        mesh.computeBoundingBox();
        box.union(mesh.boundingBox ?? NEVER);
      }
      const { x, z } = toGround(one.hex, TILE_RADIUS);
      const middle = box.getCenter(new THREE.Vector3());
      expect(Math.hypot(middle.x - x, middle.z - z), one.type).toBeLessThan(0.5);
      const ground = topOf(island.tiles.get(hexKey(one.hex)));
      expect(box.max.y, one.type).toBeGreaterThan(ground + 0.2);
      expect(box.min.y, one.type).toBeGreaterThan(ground - 0.2);
    }
  });

  it("keeps within the flat middle of a tile, also when sails turn", () => {
    const levels = [1, ...MILESTONES.levels];
    for (const type of types) {
      for (const level of levels) {
        for (const hex of plains.slice(0, 12)) {
          for (const part of LOOKS[type].parts(building(1, type, hex, level), [], LEVEL)) {
            const geometry = LOOKS[type].shapes[part.shape]!;
            const position = geometry.getAttribute("position");
            const hub = geometry.boundingBox!.getCenter(new THREE.Vector3());
            let far = 0;
            for (let i = 0; i < position.count; i += 1) {
              const corner = new THREE.Vector3().fromBufferAttribute(position, i);
              // Spinning brings every corner to the side once.
              if (part.spins) corner.x = Math.hypot(corner.x - hub.x, corner.y - hub.y);
              corner.applyAxisAngle(new THREE.Vector3(0, 1, 0), part.turn ?? 0);
              far = Math.max(far, Math.hypot(corner.x + (part.x ?? 0), corner.z + (part.z ?? 0)));
            }
            expect(far, `${type} ${part.shape} at level ${level}`).toBeLessThanOrEqual(FLAT_RADIUS + 0.01);
          }
        }
      }
    }
  });

  it("follows added, removed, moved and upgraded buildings through many random changes", () => {
    let seed = 3;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const near = tiles.filter(tile => tile.height > 0 && distance(tile.hex, { q: 0, r: 0 }) <= 3).map(tile => tile.hex);
    const view = createBuildings(island);
    let now: Building[] = [];
    let id = 0;
    for (let step = 0; step < 300; step += 1) {
      const free = near.filter(hex => !now.some(one => hexKey(one.hex) === hexKey(hex)));
      const kind = random(10);
      if ((kind < 5 || now.length === 0) && free.length > 0) {
        id += 1;
        now.push(building(id, types[random(types.length)]!, free[random(free.length)]!, 1 + random(60)));
      } else if (kind < 7) now.splice(random(now.length), 1);
      // The game changes its buildings in place, so the view must notice that too.
      else if (kind < 8 && free.length > 0) now[random(now.length)]!.hex = free[random(free.length)]!;
      else now[random(now.length)]!.level += 1 + random(20);
      view.show(now);
      view.update(5);
      expect(picture(view)).toEqual(picture(fresh(now)));
    }
  });

  it("rests when nothing has changed", () => {
    const view = fresh(town);
    expect(view.update(0.1)).toBe(true);
    expect(view.update(0.1)).toBe(false);
    const versions = meshes(view).map(mesh => mesh.instanceMatrix.version);
    view.show(town.map(one => ({ ...one, yard: 5, boost: 3 })));
    expect(view.update(0.1)).toBe(false);
    expect(meshes(view).map(mesh => mesh.instanceMatrix.version)).toEqual(versions);
  });

  it("turns the sails of a mill as fast as it is busy, whatever the pictures per second", () => {
    const hex = tiles.find(tile => tile.height === 2)!.hex;
    const mill = [building(1, "mill", hex)];
    const turned = (running: number, steps: number) => {
      const view = fresh(mill);
      view.update(0);
      view.setRunning(new Map([[1, { running }]]));
      let moved = false;
      for (let i = 0; i < steps; i += 1) moved = view.update(1 / steps) || moved;
      return { moved, sails: matrices(meshes(view).find(mesh => mesh.geometry === sails)!) };
    };
    const still = turned(0, 1);
    expect(still.moved).toBe(false);
    // A smoothed number that only creeps toward 0 lets the view rest too.
    expect(turned(0.001, 1).moved).toBe(false);
    expect(turned(1, 1).moved).toBe(true);
    expect(turned(1, 1).sails).not.toEqual(still.sails);
    expect(turned(1, 60).sails).toEqual(turned(1, 4).sails);
    expect(turned(0.5, 2).sails).not.toEqual(turned(1, 2).sails);
  });

  it("lets new and upgraded buildings bounce, but not the town it starts with", () => {
    const first = building(1, "farm", plains[0]!);
    const view = fresh([first]);
    expect(height(view, "farm", "farmstead")).toBeCloseTo(1);

    const more = [first, building(2, "bakery", plains[1]!)];
    view.show(more);
    expect(height(view, "bakery", "bakehouse")).toBeLessThan(0.9);
    expect(height(view, "farm", "farmstead")).toBeCloseTo(1);
    expect(view.update(0.1)).toBe(true);
    view.update(1);
    expect(height(view, "bakery", "bakehouse")).toBeCloseTo(1);
    expect(view.update(0.1)).toBe(false);

    view.show([{ ...first, level: 2 }, more[1]!]);
    expect(view.update(0.1)).toBe(true);
    expect(height(view, "farm", "farmstead")).not.toBeCloseTo(1);
    view.update(1);
    expect(height(view, "farm", "farmstead")).toBeCloseTo(1);
  });

  it("makes houses denser at each milestone, up to four houses", () => {
    const parts = [1, ...MILESTONES.levels].map(level =>
      LOOKS.house.parts(building(1, "house", plains[0]!, level), [], LEVEL).length);
    expect(parts).toEqual([1, 2, 3, 4, 4]);
  });

  it("joins fields that touch on the same level, and leaves a fence toward all others", () => {
    const flat = (hex: Hex) => island.tiles.get(hexKey(hex))?.height === 1;
    const middle = plains.find(hex => neighbors(hex).every(flat))!;
    const joined = (around: Building[]) => {
      const view = fresh([building(1, "field", middle), ...around]);
      return ["open", "first", "second", "full"].map(shape => copies(view, "field", shape));
    };
    const beside = (i: number) => ({ q: middle.q + DIRECTIONS[i]!.q, r: middle.r + DIRECTIONS[i]!.r });
    expect(joined([])).toEqual([6, 0, 0, 0]);
    // Another type beside it changes nothing.
    expect(joined([building(2, "house", beside(0))])).toEqual([6, 0, 0, 0]);
    // Two fields: each has two pieces that reach toward the other.
    expect(joined([building(2, "field", beside(0))])).toEqual([8, 2, 2, 0]);
    // Three that all touch: where they meet, each has a piece that is all wheat.
    expect(joined([building(2, "field", beside(0)), building(3, "field", beside(1))])).toEqual([9, 3, 3, 3]);
  });

  it("does not join fields across a step of the land", () => {
    const step = (low: Tile) => neighbors(low.hex).find(hex => island.tiles.get(hexKey(hex))?.height === 2);
    const low = tiles.find(tile => tile.height === 1 && step(tile))!;
    const view = fresh([building(1, "field", low.hex), building(2, "field", step(low)!)]);
    expect(copies(view, "field", "open")).toBe(12);
  });

  it("tells a look every building next door, also one at another height", () => {
    const step = (low: Tile) => neighbors(low.hex).find(hex => island.tiles.get(hexKey(hex))?.height === 2);
    const low = tiles.find(tile => tile.height === 1 && step(tile))!;
    const parts = vi.spyOn(LOOKS.field, "parts");
    fresh([building(1, "farm", low.hex), building(2, "field", step(low)!)]);
    expect(parts.mock.lastCall![1].map(one => one.type)).toEqual(["farm"]);
    parts.mockRestore();
  });

  it("lets no joined field hang over a slope of a hill", () => {
    const ground = createIsland(island);
    ground.showLand(tiles.map(tile => tile.hex));
    const land = ground.group.children[0]!;
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const hill = (hex: Hex) => island.tiles.get(hexKey(hex))?.height === 2;
    const top = topOf(tiles.find(tile => tile.height === 2));
    const view = createBuildings(island);
    const matrix = new THREE.Matrix4();
    let joined = 0;
    for (const tile of tiles.filter(one => hill(one.hex))) {
      for (const next of neighbors(tile.hex).slice(0, 3).filter(hill)) {
        view.show([building(1, "field", tile.hex), building(2, "field", next)]);
        view.update(1);
        if (copies(view, "field", "first") === 0) continue;
        joined += 1;
        // Beyond the flat middle of a tile, a field is only there where it reaches toward another one.
        const points = new Map<string, THREE.Vector3>();
        for (const mesh of meshes(view)) {
          const position = mesh.geometry.getAttribute("position");
          for (let copy = 0; copy < mesh.count; copy += 1) {
            mesh.getMatrixAt(copy, matrix);
            for (let i = 0; i < position.count; i += 1) {
              const point = new THREE.Vector3().fromBufferAttribute(position, i);
              if (Math.hypot(point.x, point.z) <= FLAT_RADIUS + 0.05) continue;
              point.applyMatrix4(matrix);
              points.set(`${point.x.toFixed(1)},${point.z.toFixed(1)}`, point);
            }
          }
        }
        for (const point of points.values()) {
          ray.set(new THREE.Vector3(point.x, 10, point.z), down);
          const under = ray.intersectObject(land)[0]?.point.y ?? -1;
          expect(under, `${hexKey(tile.hex)} to ${hexKey(next)}`).toBeGreaterThan(top - BEVEL - 0.01);
        }
      }
    }
    expect(joined).toBeGreaterThan(5);
  });

  it("measures a shape that comes without a box around it", () => {
    const shape = LOOKS.house.shapes.cottage!;
    shape.boundingBox = null;
    const view = fresh([building(1, "house", plains[0]!)]);
    view.ghost("house", plains[1]!);
    expect(copies(view, "house", "cottage")).toBe(1);
    expect(shape.boundingBox).not.toBeNull();
  });

  it("shows a ghost see-through, and different where it does not fit", () => {
    const view = fresh(town);
    view.update(1);
    const before = picture(view);
    view.ghost("mill", plains[40]!, { fits: true });
    expect(view.update(0)).toBe(true);
    const fitting = ghosts(view).at(-1)!.material as THREE.MeshStandardMaterial;
    expect(fitting.transparent && fitting.opacity < 1).toBe(true);
    view.ghost("mill", plains[40]!, { fits: false });
    expect(ghosts(view).at(-1)!.material).not.toBe(fitting);
    expect(picture(view)).toEqual(before);

    view.ghost(null);
    expect(ghosts(view)).toHaveLength(0);
    expect(view.update(0)).toBe(true);
    expect(view.update(0)).toBe(false);
  });

  it("leaves the old place of a moving building empty until the ghost is gone", () => {
    const view = fresh(town);
    view.update(1);
    const before = picture(view);
    const moved = town.find(one => one.type === "bakery")!;
    view.ghost("bakery", plains[40]!, { moving: moved.id });
    expect(copies(view, "bakery", "bakehouse")).toBe(0);
    // The town changes meanwhile: it stays hidden.
    view.show(town);
    expect(copies(view, "bakery", "bakehouse")).toBe(0);
    view.ghost(null);
    expect(picture(view)).toEqual(before);
    expect(view.update(0)).toBe(true);
    expect(view.update(0)).toBe(false);
  });

  /** 200 buildings of all types, every other one a producer or a field. */
  const crowd = tiles.filter(tile => tile.height > 0).concat(tiles).slice(0, 200)
    .map((tile, i) => building(i + 1, types[i % types.length]!, tile.hex, 1 + (i % 60)));

  it("draws 200 buildings with at most 20 draw calls, shadows included", () => {
    const drawn = meshes(fresh(crowd)).flatMap(mesh => (mesh.castShadow ? [mesh, mesh] : [mesh]));
    expect(drawn.length).toBeLessThanOrEqual(20);
    const triangles = drawn.reduce((sum, mesh) => sum + (mesh.count * mesh.geometry.getAttribute("position").count) / 3, 0);
    // The island takes up to 15,000 of the 300,000 that a picture may have.
    expect(triangles).toBeLessThan(250_000);
  });

  it("adds a building to 200 others in less than 2 milliseconds", () => {
    const view = fresh(crowd);
    const more = [...crowd, building(1000, "house", plains[3]!)];
    let best = Infinity;
    for (let i = 0; i < 20; i += 1) {
      const start = performance.now();
      view.show(more);
      best = Math.min(best, performance.now() - start);
      view.show(crowd);
    }
    expect(best).toBeLessThan(2);
  });
});
