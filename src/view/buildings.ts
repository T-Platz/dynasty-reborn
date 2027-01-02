// The buildings on the island: follows what stands in the town and changes only what differs.
import * as THREE from "three";
import type { BuildingType } from "../data/buildings";
import type { Building } from "../economy/types";
import { hexKey, neighbors, toGround, type Hex } from "../grid/hex";
import type { Island } from "../island/types";
import { createInstances, type Copy } from "./instances";
import { bakery } from "./looks/bakery";
import { farm } from "./looks/farm";
import { field } from "./looks/field";
import { house } from "./looks/house";
import { marketplace } from "./looks/marketplace";
import { mill } from "./looks/mill";
import { storehouse } from "./looks/storehouse";
import type { Look, Part } from "./looks/types";
import { TILE_RADIUS, topOf } from "./sizes";
import { chance, matte } from "./triangles";

export const LOOKS: Record<BuildingType, Look> = { farm, field, mill, bakery, storehouse, house, marketplace };

/** Radians per second of the sails of a mill that is fully busy. */
const SPIN = 2;
/** Less busy than this, sails stand still. The numbers of the overview are smoothed and only creep toward 0. */
const STILL = 0.02;
/** Seconds of a bounce. */
const BOUNCE = 0.5;
/** Shapes that stay below this cast no shadow. A shadow is one more draw call. */
const LOW = 0.45;
/** How far a ghost floats above the ground. */
const FLOAT = 0.15;

const seeThrough = (tint: string, glow: string, opacity: number) => new THREE.MeshStandardMaterial({
  vertexColors: true, flatShading: true, roughness: 0.95, color: tint, emissive: glow,
  transparent: true, opacity, depthWrite: false,
});

interface Standing {
  type: BuildingType;
  hex: Hex;
  level: number;
  /** Everything that decides what it looks like. */
  key: string;
  parts: Part[];
  /** One for each part. */
  copies: Copy[];
  /** Of what spins. */
  angle: number;
  /** Seconds since the bounce began, or null. */
  bounce: number | null;
  /** Whether it was not there a moment ago. It then grows while it bounces. */
  born: boolean;
}

/** How much wider and higher than normal a building is in its bounce. */
function stretch({ bounce, born }: Standing): [wide: number, high: number] {
  if (bounce === null) return [1, 1];
  const t = bounce / BOUNCE;
  const wave = 0.28 * Math.sin(t * 3 * Math.PI) * (1 - t);
  const size = born ? Math.min(1, 0.45 + 2 * t) : 1;
  return [size * (1 - wave / 2), size * (1 + wave)];
}

/** The box around a shape, measured if nobody has done so yet. */
function boxOf(geometry: THREE.BufferGeometry): THREE.Box3 {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

const matrix = new THREE.Matrix4();
const step = new THREE.Matrix4();

export function createBuildings(island: Island) {
  const group = new THREE.Group();
  const ghosts = new THREE.Group();
  group.add(ghosts);
  const material = matte();
  // Pale where it fits, red all over where it does not.
  const fitting = seeThrough("#ffffff", "#3a4434", 0.88);
  const unfitting = seeThrough("#ff7078", "#800014", 0.86);
  // Drawn before the ghost, so that only its nearest faces are seen through.
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });

  const instances = new Map<THREE.BufferGeometry, ReturnType<typeof createInstances>>();
  const standing = new Map<number, Standing>();
  let town: readonly Building[] = [];
  let running: ReadonlyMap<number, { running: number }> = new Map();
  /** The building whose ghost is shown somewhere else. */
  let moving: number | undefined;
  let first = true;
  let changed = false;

  function instancesOf(geometry: THREE.BufferGeometry) {
    let found = instances.get(geometry);
    if (!found) {
      found = createInstances(geometry, material);
      found.mesh.castShadow = boxOf(geometry).max.y > LOW;
      found.mesh.receiveShadow = true;
      instances.set(geometry, found);
      group.add(found.mesh);
    }
    return found;
  }

  /** Where a part of a building on `hex` stands, into `matrix`. */
  function locate(part: Part, geometry: THREE.BufferGeometry, hex: Hex, lift: number, wide = 1, high = 1, angle = 0) {
    const { x, z } = toGround(hex, TILE_RADIUS);
    matrix.makeTranslation(x, topOf(island.tiles.get(hexKey(hex))) + lift, z);
    matrix.multiply(step.makeScale(wide, high, wide));
    matrix.multiply(step.makeTranslation(part.x ?? 0, 0, part.z ?? 0));
    matrix.multiply(step.makeRotationY(part.turn ?? 0));
    if (part.spins) {
      const middle = boxOf(geometry).getCenter(new THREE.Vector3());
      matrix.multiply(step.makeTranslation(middle.x, middle.y, middle.z));
      matrix.multiply(step.makeRotationZ(angle));
      matrix.multiply(step.makeTranslation(-middle.x, -middle.y, -middle.z));
    }
    return matrix;
  }

  /** Calls `use` for every part, with its shape and where it is. */
  function eachPart(building: Standing, use: (matrix: THREE.Matrix4, geometry: THREE.BufferGeometry, i: number) => void) {
    const [wide, high] = stretch(building);
    building.parts.forEach((part, i) => {
      const geometry = LOOKS[building.type].shapes[part.shape]!;
      use(locate(part, geometry, building.hex, 0, wide, high, building.angle), geometry, i);
    });
  }

  function takeAway({ type, parts, copies }: Standing): void {
    parts.forEach((part, i) => instancesOf(LOOKS[type].shapes[part.shape]!).remove(copies[i]!));
  }

  /** The buildings by tile, without the one that is being moved. */
  function byTile(): Map<string, Building> {
    return new Map(town.filter(building => building.id !== moving).map(building => [hexKey(building.hex), building]));
  }

  function touching(tiles: Map<string, Building>, hex: Hex): Building[] {
    return neighbors(hex).flatMap(next => tiles.get(hexKey(next)) ?? []);
  }

  /** As `Look.parts` wants it. */
  function flat(hex: Hex): boolean[] {
    const height = (at: Hex) => island.tiles.get(hexKey(at))?.height ?? -1;
    const own = height(hex);
    const around = neighbors(hex).map(height);
    // Only hills have slopes. One begins at a corner of the top where one of the three tiles there lies lower.
    return around.map((next, i) =>
      next === own && (own < 2 || (around[(i + 5) % 6]! >= own && around[(i + 1) % 6]! >= own)));
  }

  function redraw(bounces: boolean): void {
    const tiles = byTile();
    const gone = new Set(standing.keys());
    for (const building of town) {
      const { id, type, level, hex: { q, r } } = building;
      gone.delete(id);
      const old = standing.get(id);
      const around = touching(tiles, building.hex);
      const hidden = id === moving;
      let key = `${type} ${q} ${r} ${level} ${hidden}`;
      for (const other of around) key += ` ${other.type} ${other.level} ${other.hex.q} ${other.hex.r}`;
      if (old?.key === key) continue;

      if (old) takeAway(old);
      const born = !old;
      const bounce = bounces && (born || level > old.level);
      const next: Standing = {
        type, hex: { q, r }, level, key,
        parts: hidden ? [] : LOOKS[type].parts(building, around, flat(building.hex)),
        copies: [],
        angle: old?.angle ?? chance(q, r, 5) * 2 * Math.PI,
        bounce: bounce ? 0 : (old?.bounce ?? null),
        born: bounce ? born : (old?.born ?? false),
      };
      eachPart(next, (at, geometry) => next.copies.push(instancesOf(geometry).add(at)));
      standing.set(id, next);
      changed = true;
    }
    for (const id of gone) {
      takeAway(standing.get(id)!);
      standing.delete(id);
      changed = true;
    }
  }

  function showGhost(building: Building, fits: boolean): void {
    const around = touching(byTile(), building.hex);
    for (const part of LOOKS[building.type].parts(building, around, flat(building.hex))) {
      const geometry = LOOKS[building.type].shapes[part.shape]!;
      locate(part, geometry, building.hex, FLOAT);
      [depthOnly, fits ? fitting : unfitting].forEach((look, i) => {
        const mesh = new THREE.Mesh(geometry, look);
        mesh.applyMatrix4(matrix);
        mesh.renderOrder = i + 1;
        ghosts.add(mesh);
      });
    }
  }

  return {
    group,

    /** Takes all buildings of the town, after every change. The first time nothing bounces. */
    show(buildings: readonly Building[]): void {
      town = buildings;
      redraw(!first);
      first = false;
    },

    /** How busy each building is, by id, as `overview.buildings` has it. Sails turn accordingly. */
    setRunning(buildings: ReadonlyMap<number, { running: number }>): void {
      running = buildings;
    },

    /**
     * A see-through building on `hex`, before it is placed. `fits` says whether it may stand there. `moving` is the
     * id of the building that is being moved there: its old place is empty meanwhile. Without type or hex, no ghost.
     */
    ghost(type: BuildingType | null, hex?: Hex, { fits = true, moving: id }: { fits?: boolean; moving?: number } = {}): void {
      changed ||= ghosts.children.length > 0;
      ghosts.clear();
      const next = type && hex ? id : undefined;
      if (next !== moving) {
        moving = next;
        redraw(false);
      }
      if (!type || !hex) return;
      const level = town.find(building => building.id === id)?.level ?? 1;
      showGhost({ id: id ?? 0, type, hex, level, yard: 0, boost: 0 }, fits);
      changed = true;
    },

    /** Call it once before each picture. Says whether anything here has changed since the last call, so whether to draw. */
    update(seconds: number): boolean {
      let moved = changed;
      changed = false;
      for (const [id, building] of standing) {
        const speed = running.get(id)?.running ?? 0;
        const spins = speed > STILL && building.parts.some(part => part.spins);
        const bouncing = building.bounce !== null;
        if (!spins && !bouncing) continue;
        if (spins) building.angle = (building.angle + SPIN * speed * seconds) % (2 * Math.PI);
        if (bouncing) {
          building.bounce! += seconds;
          if (building.bounce! >= BOUNCE) building.bounce = null;
        }
        eachPart(building, (at, geometry, i) => {
          if (bouncing || building.parts[i]!.spins) instancesOf(geometry).move(building.copies[i]!, at);
        });
        moved = true;
      }
      return moved;
    },

    /** Frees the memory on the graphics card. The shapes of the looks stay, for the next island. */
    dispose(): void {
      for (const one of instances.values()) one.dispose();
      for (const one of [material, fitting, unfitting, depthOnly]) one.dispose();
    },
  };
}
