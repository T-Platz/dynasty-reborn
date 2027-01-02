/**
 * The view on the island: turns gestures into a place and a width, and these into a Three.js camera.
 *
 * With a fixed angle, everything follows from one fact: a finger points from the camera in a fixed direction, so the
 * spot it touches on the ground is `camera + height * slope`. `slope` depends only on the place on the screen, `height`
 * only on the zoom. That makes it possible to solve exactly for the view in which a spot lies under a finger.
 */
import { MathUtils, Matrix4, Ray, Vector3, type PerspectiveCamera } from "three";
import type { Gesture, Point } from "./gestures";

/**
 * The only place for the angle, in degrees. Steeper than 50, one sees mostly roofs. Flatter than 45, a row of tiles
 * gets too low for a thumb. `turn` is how far the viewer has walked around the island.
 */
const ANGLE = { down: 48, turn: 0 };
/** Degrees from top to bottom. A narrow lens from far away: tiles at the top look only a little smaller than at the bottom. */
const LENS = 18;
/** Tiles across the width of the screen. */
const TILES = { closest: 4, start: 5.5, farthest: 14 };

/** Seconds until a glide has lost two thirds of its speed. Map apps take about twice as long, but our island is small. */
const GLIDE = 0.25;
/** The same outside the edge: a fast glide bumps softly against it. */
const GLIDE_OUTSIDE = 0.05;
/** Points per second at which a glide ends. */
const GLIDE_ENDS = 12;
/** Above this speed in points per second, nobody can aim at a tile. A touch then only stops the map. */
const RUSHING = 80;
/** Seconds until two thirds of the way back from behind the edge are done. All of it takes about a third of a second. */
const SPRING = 0.1;
/** Share of the finger's movement that still arrives just behind the edge, as on iOS. Further out it becomes less. */
const RESISTANCE = 0.55;
/** How far the view gives way behind the edge: a quarter of the screen width, and a quarter of the tiles across. */
const GIVES = { edge: 0.25, zoom: Math.log(1.25) };
/**
 * When nobody touches the map, the sea beyond the outermost tiles fills at most this share of the screen. More looks
 * lost. With less, the far coast could not be pulled down to where a thumb reaches.
 */
const SEA = 0.4;
/** Seconds of a flight: a short one, what every screen width adds, and the longest. */
const FLIGHT = { least: 0.3, perWidth: 0.12, most: 0.8 };

/** A place in the world. `y` is the height above the ground, 0 if missing. */
export interface Spot {
  x: number;
  z: number;
  y?: number;
}

/** The land in ground units, from the middle of its outermost tiles on each side. */
export interface Area {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Setup {
  camera: PerspectiveCamera;
  /** What the camera draws on. It fills the page. */
  screen: { readonly clientWidth: number; readonly clientHeight: number };
  tileWidth: number;
  area: Area;
  /** Height of the land under a point of the screen. A hill is nearer to the camera, so it moves a little faster. */
  heightAt?: (x: number, y: number) => number;
}

interface View {
  /** The ground below the middle of the free part of the screen. */
  x: number;
  z: number;
  /** Ground units across the middle of the screen. */
  width: number;
}

/** `goal` is where a flight was sent to, `to` the middle of the view that shows it. */
type Motion =
  | { kind: "glide"; x: number; z: number }
  | { kind: "flight"; goal: Spot | null; from: Spot; to: Spot; seconds: number; passed: number };

/** Behind a limit, `over` comes out smaller, and never reaches `free + gives`. The first `free` of it pass unchanged. */
function soften(over: number, free: number, gives: number): number {
  return over <= free ? over : free + gives * (1 - 1 / (1 + (RESISTANCE * (over - free)) / gives));
}

/** The nearest place in the area. Its corners are round: behind the corner of a round island there is only sea. */
function nearestIn({ minX, maxX, minZ, maxZ }: Area, { x, z }: Spot): { x: number; z: number } {
  const corner = Math.min(maxX - minX, maxZ - minZ) / 4;
  const innerX = MathUtils.clamp(x, minX + corner, maxX - corner);
  const innerZ = MathUtils.clamp(z, minZ + corner, maxZ - corner);
  const way = Math.hypot(x - innerX, z - innerZ);
  const share = way > corner ? corner / way : 1;
  return { x: innerX + (x - innerX) * share, z: innerZ + (z - innerZ) * share };
}

export type IslandCamera = ReturnType<typeof createCamera>;

export function createCamera({ camera, screen, tileWidth, area, heightAt = () => 0 }: Setup) {
  const down = MathUtils.degToRad(ANGLE.down);
  const turn = MathUtils.degToRad(ANGLE.turn);
  const ahead = new Vector3(-Math.sin(turn) * Math.cos(down), -Math.sin(down), -Math.cos(turn) * Math.cos(down));
  const right = new Vector3(Math.cos(turn), 0, -Math.sin(turn));
  const up = new Vector3().crossVectors(right, ahead);
  camera.fov = LENS;
  camera.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, ahead.clone().negate()));

  const size = { width: 1, height: 1 };
  /** Half the width and height of the picture at distance 1. */
  const half = { x: 1, y: Math.tan(MathUtils.degToRad(LENS / 2)) };
  const covered = { top: 0, bottom: 0 };

  const view: View = { ...nearestIn(area, { x: (area.minX + area.maxX) / 2, z: (area.minZ + area.maxZ) / 2 }), width: TILES.start * tileWidth };
  let touched = false;
  /** Of the fingers that hold the map: the spots below them, and the view if it had followed them without limits. */
  let grip = { anchors: [] as Required<Spot>[], wanted: { ...view }, free: { edge: 0, zoom: 0 }, area };
  /** As far as the view may get behind the limits, however often the fingers change during one touch. */
  let wall = { edge: 0, zoom: 0 };
  /** The zoom springs back around this point of the screen. */
  let pivot: Point = { x: 0, y: 0 };
  let motion: Motion | null = null;
  let lessMotion = false;
  let changed = true;

  const cameraHeight = (width: number) => (width / 2 / half.x) * Math.sin(down);
  const pointsPerUnit = () => size.width / view.width;

  function directionTo(x: number, y: number): Vector3 {
    return ahead.clone()
      .addScaledVector(right, ((2 * x) / size.width - 1) * half.x)
      .addScaledVector(up, (1 - (2 * y) / size.height) * half.y);
  }
  /** Steps along the ground for each step down, on the way from the camera to a point of the screen. */
  function slope(x: number, y: number): { x: number; z: number } {
    const way = directionTo(x, y);
    return { x: -way.x / way.y, z: -way.z / way.y };
  }
  /** For the middle of the free part of the screen. */
  const middleSlope = () => slope(size.width / 2, (covered.top + size.height - covered.bottom) / 2);

  function pointAt(x: number, y: number, height = 0): Required<Spot> {
    const there = slope(x, y);
    const middle = middleSlope();
    const above = cameraHeight(view.width);
    return {
      x: view.x + above * (there.x - middle.x) - height * there.x,
      y: height,
      z: view.z + above * (there.z - middle.z) - height * there.z,
    };
  }

  function place(): Vector3 {
    const above = cameraHeight(view.width);
    const middle = middleSlope();
    return new Vector3(view.x - above * middle.x, above, view.z - above * middle.z);
  }

  /** The middle of the view for which this spot is in the middle, also if it lies on a hill. */
  function middleFor({ x, z, y = 0 }: Spot): { x: number; z: number } {
    const middle = middleSlope();
    return { x: x + y * middle.x, z: z + y * middle.z };
  }

  const zoomLimit = (width: number) =>
    MathUtils.clamp(width, TILES.closest * tileWidth, TILES.farthest * tileWidth);
  const overZoom = (width: number) => Math.log(width / zoomLimit(width));

  /** Where the middle of the view may rest. The farther away, the smaller: from far away the island stays in the middle. */
  function restArea(): Area {
    const { minX, maxX, minZ, maxZ } = area;
    const depth = (view.width * (size.height - covered.top - covered.bottom)) / size.width / Math.sin(down);
    const x = Math.min((0.5 - SEA) * view.width, (maxX - minX) / 2);
    const z = Math.min((0.5 - SEA) * depth, (maxZ - minZ) / 2);
    return { minX: minX + x, maxX: maxX - x, minZ: minZ + z, maxZ: maxZ - z };
  }
  function overEdge(limits: Area): number {
    const edge = nearestIn(limits, view);
    return Math.hypot(view.x - edge.x, view.z - edge.z);
  }
  /** Brings the view to `over` ground units behind the edge. */
  function putBehind(limits: Area, over: number) {
    const edge = nearestIn(limits, view);
    const way = Math.hypot(view.x - edge.x, view.z - edge.z);
    if (!way) return;
    view.x = edge.x + ((view.x - edge.x) * over) / way;
    view.z = edge.z + ((view.z - edge.z) * over) / way;
  }

  /**
   * One finger feels the edge. For a zoom only the whole land counts, or the spots would slip away from two fingers
   * whenever somebody wants to see more. The view settles when they let go.
   */
  function takeGrip(limits: Area, fingers: Point[] = []) {
    grip = {
      anchors: fingers.map(({ x, y }) => pointAt(x, y, heightAt(x, y))),
      wanted: { ...view },
      free: { edge: overEdge(limits), zoom: Math.abs(overZoom(view.width)) },
      area: limits,
    };
  }

  /** Takes over what the fingers want, with resistance behind the limits. */
  function follow(at: Point, width: number, middleAt: (above: number) => { x: number; z: number }) {
    pivot = at;
    motion = null;
    changed = true;
    const over = overZoom(width);
    const zoom = Math.min(wall.zoom, soften(Math.abs(over), grip.free.zoom, GIVES.zoom));
    view.width = zoomLimit(width) * Math.exp(Math.sign(over) * zoom);
    grip.wanted = { ...middleAt(cameraHeight(view.width)), width };
    Object.assign(view, { x: grip.wanted.x, z: grip.wanted.z });
    const gives = GIVES.edge * view.width;
    putBehind(grip.area, soften(overEdge(grip.area), grip.free.edge, gives));
    putBehind(area, Math.min(overEdge(area), Math.max(wall.edge, gives)));
  }

  function zoomAround(at: Point, factor: number) {
    const there = slope(at.x, at.y);
    const middle = middleSlope();
    const before = cameraHeight(view.width);
    const { x, z, width } = grip.wanted;
    follow(at, width / factor, above => ({
      x: x + (before - above) * (there.x - middle.x),
      z: z + (before - above) * (there.z - middle.z),
    }));
  }

  function drag(fingers: Point[]) {
    const slopes = fingers.map(({ x, y }) => slope(x, y));
    // Where the camera would have to be at height 0. From there, every meter up moves it back along the slope.
    const roots = grip.anchors.map(({ x, y, z }, i) => ({ x: x + y * slopes[i]!.x, z: z + y * slopes[i]!.z }));
    const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const at = { x: average(fingers.map(({ x }) => x)), y: average(fingers.map(({ y }) => y)) };
    let { width } = grip.wanted;
    if (roots.length === 2) {
      const gap = Math.hypot(slopes[0]!.x - slopes[1]!.x, slopes[0]!.z - slopes[1]!.z);
      const above = Math.hypot(roots[0]!.x - roots[1]!.x, roots[0]!.z - roots[1]!.z) / gap;
      if (gap > 0 && above > 0) width = (above / Math.sin(down)) * 2 * half.x;
    }
    const middle = middleSlope();
    follow(at, width, above => ({
      x: average(roots.map(({ x }, i) => x - above * (slopes[i]!.x - middle.x))),
      z: average(roots.map(({ z }, i) => z - above * (slopes[i]!.z - middle.z))),
    }));
  }

  function glide(at: Point, speed: Point) {
    // The speed on the ground is measured where the finger was, because far tiles are smaller.
    const from = pointAt(at.x, at.y);
    const to = pointAt(at.x + speed.x / 100, at.y + speed.y / 100);
    const x = (from.x - to.x) * 100;
    const z = (from.z - to.z) * 100;
    const edge = nearestIn(restArea(), view);
    const outward = (view.x - edge.x) * x + (view.z - edge.z) * z > 0;
    if (!outward && !lessMotion) motion = { kind: "glide", x, z };
  }

  function handle(gesture: Gesture) {
    if (gesture.kind === "down") {
      motion = null;
      touched = true;
      wall = { edge: overEdge(area), zoom: Math.max(GIVES.zoom, Math.abs(overZoom(view.width))) };
      takeGrip(area);
    } else if (gesture.kind === "up") {
      touched = false;
      if (gesture.speed.x || gesture.speed.y) glide(gesture.at, gesture.speed);
    } else if (gesture.kind === "grab") {
      takeGrip(gesture.fingers.length > 1 ? area : restArea(), gesture.fingers);
    } else if (gesture.kind === "drag") {
      drag(gesture.fingers);
    } else if (gesture.kind === "zoom") {
      zoomAround(gesture.at, gesture.factor);
    }
  }

  function flyTo(to: { x: number; z: number }, goal: Spot | null) {
    const way = Math.hypot(to.x - view.x, to.z - view.z);
    motion = null;
    if (way * pointsPerUnit() < 1) return;
    const seconds = lessMotion ? 0 : Math.min(FLIGHT.most, FLIGHT.least + (FLIGHT.perWidth * way) / view.width);
    motion = { kind: "flight", goal, from: { x: view.x, z: view.z }, to, seconds, passed: 0 };
  }

  function moveOn(seconds: number) {
    if (motion?.kind === "flight") {
      motion.passed += seconds;
      const t = motion.seconds ? Math.min(1, motion.passed / motion.seconds) : 1;
      const share = t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
      view.x = MathUtils.lerp(motion.from.x, motion.to.x, share);
      view.z = MathUtils.lerp(motion.from.z, motion.to.z, share);
      changed = true;
      if (t === 1) motion = null;
      return;
    }
    if (motion) {
      view.x += motion.x * seconds;
      view.z += motion.z * seconds;
      const slower = Math.exp(-seconds / (outside() ? GLIDE_OUTSIDE : GLIDE));
      motion.x *= slower;
      motion.z *= slower;
      changed = true;
      if (Math.hypot(motion.x, motion.z) * pointsPerUnit() < GLIDE_ENDS) motion = null;
    }
    if (!touched) springBack(lessMotion ? 0 : Math.exp(-seconds / SPRING));
  }

  const outside = () => overEdge(restArea()) * pointsPerUnit() > 0.01;

  /** `left` is the share of the way that is still open afterwards. */
  function springBack(left: number) {
    const over = overZoom(view.width);
    if (over) {
      const before = pointAt(pivot.x, pivot.y);
      // A thousandth of the width is less than half a point.
      view.width = zoomLimit(view.width) * (Math.abs(over) < 0.001 ? 1 : Math.exp(over * left));
      const after = pointAt(pivot.x, pivot.y);
      view.x += before.x - after.x;
      view.z += before.z - after.z;
      changed = true;
    }
    if (outside()) {
      const limits = restArea();
      const way = overEdge(limits);
      putBehind(limits, way * pointsPerUnit() < 0.3 ? 0 : way * left);
      changed = true;
    }
  }

  function measure() {
    const { clientWidth: width, clientHeight: height } = screen;
    if (!width || !height || (width === size.width && height === size.height)) return;
    Object.assign(size, { width, height });
    half.x = half.y * (width / height);
    changed = true;
  }
  measure();

  const moveTo = (spot: Spot) => flyTo(nearestIn(restArea(), middleFor(spot)), spot);

  function screenOf({ x, y = 0, z }: Spot): Point {
    const way = new Vector3(x, y, z).sub(place());
    const depth = way.dot(ahead);
    return {
      x: ((way.dot(right) / depth / half.x + 1) * size.width) / 2,
      y: ((1 - way.dot(up) / depth / half.y) * size.height) / 2,
    };
  }

  return {
    handle,

    /** Call it once before each picture. Says whether anything has changed since the last call, so whether to draw. */
    update(seconds: number): boolean {
      measure();
      // In small steps, so that a slow phone glides as far as a fast one.
      const steps = Math.ceil(seconds * 120);
      for (let step = 0; step < steps; step++) moveOn(seconds / steps);
      if (!changed) return false;
      changed = false;
      camera.position.copy(place());
      camera.aspect = size.width / size.height;
      // Close around the land, so that surfaces do not flicker into each other even from far away.
      const distance = camera.position.y / Math.sin(down);
      camera.near = distance / 2;
      camera.far = distance * 2;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return true;
    },

    /** A finger is on the map, or the view is still gliding, flying or springing back. */
    get moving() { return touched || motion !== null || outside() || overZoom(view.width) !== 0; },

    /**
     * Gliding too fast to aim at anything: a touch now only stops the map. Meant for `connectGestures`.
     * A flight does not count. It can start after a first tap, and the second one should still be a tap.
     */
    get rushing() {
      return motion?.kind === "glide" && Math.hypot(motion.x, motion.z) * pointsPerUnit() > RUSHING;
    },

    /** No glides, and flights arrive at once. */
    get lessMotion() { return lessMotion; },
    set lessMotion(value) { lessMotion = value; },

    get tilesAcross() { return view.width / tileWidth; },

    /** From the camera through a point of the screen. */
    ray: (x: number, y: number) => new Ray(place(), directionTo(x, y).normalize()),
    /** What a point of the screen touches on a level plane of this height. */
    pointAt: (x: number, y: number, height = 0) => pointAt(x, y, height),
    /** And back: where a place is on the screen. May be outside of it. */
    screenOf,

    /** Flies there. The spot ends in the middle of the free part of the screen, or as near to it as the edge allows. */
    moveTo,

    /**
     * How much of the screen is covered by bars and an open sheet, in points. Call it once when a sheet opens or
     * closes, with its final height. Nothing jumps, but the edge of the island then counts for the free part only.
     * So a building on the coast can be seen above a sheet, and the map comes back when the sheet closes.
     */
    cover(top: number, bottom: number) {
      if (top === covered.top && bottom === covered.bottom) return;
      const { x, z } = pointAt(size.width / 2, (top + size.height - bottom) / 2);
      Object.assign(covered, { top, bottom });
      Object.assign(view, { x, z });
      // A zoom that is just happening goes on from here.
      Object.assign(grip.wanted, { x, z });
      if (motion?.kind === "flight" && motion.goal) moveTo(motion.goal);
      else if (outside()) flyTo(nearestIn(restArea(), view), null);
    },

    /** Flies to the spot, but only if its tile is not completely in the free part of the screen. */
    keepVisible(spot: Spot) {
      const { x, y } = screenOf(spot);
      const tile = tileWidth * pointsPerUnit();
      const seen = x >= tile / 2 && x <= size.width - tile / 2
        && y >= covered.top + tile / 2 && y <= size.height - covered.bottom - tile / 2;
      if (!seen) moveTo(spot);
    },
  };
}
