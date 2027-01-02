import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { WORLDS } from "../data/worlds";
import { toGround } from "../grid/hex";
import { generateIsland } from "../island/generate";
import { createCamera, type Spot } from "./camera";
import type { Point } from "./gestures";

const TILE = Math.sqrt(3);
const AREA = { minX: -16, maxX: 16, minZ: -14, maxZ: 14 };
/** A full square of land, so that only its edges matter. */
const LAND = Array.from({ length: 33 * 29 }, (_, i) => ({ x: AREA.minX + (i % 33), z: AREA.minZ + Math.floor(i / 33) }));
const STILL = { x: 0, y: 0 };
const MIDDLE = { x: 201, y: 437 };

function setup({ height = 874, width = 402, heightAt }: { height?: number; width?: number; heightAt?: () => number } = {}) {
  const screen = { clientWidth: width, clientHeight: height };
  const three = new PerspectiveCamera();
  const camera = createCamera({ camera: three, screen, tileWidth: TILE, land: LAND, heightAt });
  camera.update(0);
  /** Until nothing moves any more. Gives the seconds it took. */
  function settle(picture = 1 / 60) {
    let seconds = 0;
    while (camera.moving && seconds < 10) {
      camera.update(picture);
      seconds += picture;
    }
    return seconds;
  }
  function drag(from: Point[], to: Point[], steps = 10) {
    camera.handle({ kind: "grab", fingers: from });
    for (let step = 1; step <= steps; step++) {
      camera.handle({
        kind: "drag",
        fingers: from.map(({ x, y }, i) => ({ x: x + ((to[i]!.x - x) * step) / steps, y: y + ((to[i]!.y - y) * step) / steps })),
      });
    }
  }
  const touch = () => camera.handle({ kind: "down" });
  const leave = (speed: Point = STILL, at: Point = MIDDLE) => camera.handle({ kind: "up", at, speed });
  const middle = () => camera.pointAt(width / 2, height / 2);
  return { camera, three, screen, settle, drag, touch, leave, middle };
}

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const way = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

describe("screen and ground", () => {
  it("lead to each other and agree with Three.js", () => {
    const { camera, three } = setup();
    for (const at of [{ x: 0, y: 0 }, { x: 402, y: 874 }, { x: 77, y: 610 }]) {
      for (const height of [0, 1.5]) {
        const spot = camera.pointAt(at.x, at.y, height);
        expect(gap(camera.screenOf(spot), at)).toBeLessThan(1e-6);
        const caster = new Raycaster();
        caster.setFromCamera(new Vector2((at.x / 402) * 2 - 1, 1 - (at.y / 874) * 2), three);
        expect(caster.ray.distanceToPoint(new Vector3(spot.x, height, spot.z))).toBeLessThan(1e-6);
      }
    }
  });

  it("show the same number of tiles across on every screen", () => {
    for (const [width, height] of [[402, 874], [402, 681], [320, 568], [1024, 768]] as const) {
      const { camera } = setup({ width, height });
      expect(camera.tilesAcross).toBe(5.5);
      const across = way(camera.pointAt(0, height / 2), camera.pointAt(width, height / 2));
      expect(across / TILE).toBeCloseTo(5.5);
    }
  });

  it("keep the middle and the zoom when the screen changes its size", () => {
    const { camera, screen, middle } = setup();
    const before = middle();
    screen.clientHeight = 681;
    expect(camera.update(0)).toBe(true);
    expect(way(camera.pointAt(201, 340.5), before)).toBeLessThan(1e-9);
    expect(camera.tilesAcross).toBe(5.5);
  });
});

describe("dragging", () => {
  it("keeps the spot under the finger", () => {
    const { camera, touch, drag } = setup();
    const from = { x: 70, y: 540 }, to = { x: 300, y: 330 };
    const spot = camera.pointAt(from.x, from.y);
    touch();
    drag([from], [to]);
    expect(gap(camera.screenOf(spot), to)).toBeLessThan(1e-6);
  });

  it("keeps the spot of a hill under the finger", () => {
    const { camera, touch, drag } = setup({ heightAt: () => 1.2 });
    const from = { x: 70, y: 540 }, to = { x: 300, y: 330 };
    const spot = camera.pointAt(from.x, from.y, 1.2);
    touch();
    drag([from], [to]);
    expect(gap(camera.screenOf(spot), to)).toBeLessThan(1e-6);
  });

  it("keeps both spots under two fingers, also if one of them is on a hill", () => {
    const from = [{ x: 140, y: 300 }, { x: 260, y: 300 }], to = [{ x: 90, y: 420 }, { x: 250, y: 420 }];
    for (const [hill, exact] of [[0, 1e-6], [1, 2]] as const) {
      const heights = [0, hill];
      const { camera, touch, drag } = setup({ heightAt: () => heights.shift()! });
      const spots = [camera.pointAt(140, 300), camera.pointAt(260, 300, hill)];
      touch();
      drag(from, to);
      for (const i of [0, 1]) expect(gap(camera.screenOf(spots[i]!), to[i]!)).toBeLessThan(exact);
    }
  });

  it("gives two fingers that turn the best view without turning", () => {
    const { camera, touch, drag } = setup();
    const to = [{ x: 150, y: 360 }, { x: 250, y: 440 }];
    const spots = [camera.pointAt(140, 400), camera.pointAt(260, 400)];
    touch();
    drag([{ x: 140, y: 400 }, { x: 260, y: 400 }], to);
    const [left, right] = spots.map(spot => camera.screenOf(spot));
    expect(gap(left!, to[0]!)).toBeCloseTo(gap(right!, to[1]!), -1);
    expect((left!.x + right!.x) / 2).toBeCloseTo(200, -1);
  });

  it("goes from one finger to two and back without a jump", () => {
    const { camera, touch, drag, leave } = setup();
    touch();
    // Far behind the edge and the zoom limit, where what is shown differs from what is wanted.
    drag([{ x: 50, y: 100 }], [{ x: 390, y: 860 }]);
    drag([{ x: 50, y: 100 }], [{ x: 390, y: 860 }]);
    drag([{ x: 50, y: 400 }, { x: 350, y: 400 }], [{ x: 180, y: 400 }, { x: 220, y: 400 }]);
    for (const fingers of [[{ x: 220, y: 400 }], [{ x: 100, y: 200 }, { x: 220, y: 400 }], [{ x: 100, y: 200 }]]) {
      const before = camera.pointAt(201, 437);
      const zoom = camera.tilesAcross;
      drag(fingers, fingers, 1);
      expect(way(camera.pointAt(201, 437), before)).toBeLessThan(1e-9);
      expect(camera.tilesAcross).toBeCloseTo(zoom, 9);
    }
    // The same for letting go and touching again.
    leave();
    camera.update(1 / 60);
    const before = camera.pointAt(201, 437);
    touch();
    drag([{ x: 100, y: 200 }], [{ x: 100, y: 200 }], 1);
    expect(way(camera.pointAt(201, 437), before)).toBeLessThan(1e-9);
  });
});

describe("gliding", () => {
  it("is short, goes where the finger went and is as long on a slow phone", () => {
    const ways = [1 / 120, 1 / 60, 0.1].map(picture => {
      const { touch, leave, middle, settle, camera } = setup();
      const spot = middle();
      touch();
      leave({ x: 1000, y: 0 });
      expect(camera.rushing).toBe(true);
      const seconds = settle(picture);
      expect(seconds).toBeLessThan(1.5);
      const end = camera.screenOf(spot);
      expect(end.y).toBeCloseTo(MIDDLE.y, 3);
      return end.x - MIDDLE.x;
    });
    expect(ways[1]).toBeGreaterThan(200);
    expect(ways[1]).toBeLessThan(300);
    for (const length of ways) expect(Math.abs(length - ways[1]!)).toBeLessThan(5);
  });

  it("starts with the speed of the finger and stops at a touch", () => {
    const { camera, touch, leave, middle } = setup();
    const at = { x: 300, y: 700 };
    const spot = camera.pointAt(at.x, at.y);
    touch();
    leave({ x: -600, y: -600 }, at);
    camera.update(0.01);
    expect(gap(camera.screenOf(spot), at) / 0.01 / Math.hypot(600, 600)).toBeCloseTo(1, 1);
    touch();
    const before = middle();
    camera.update(0.1);
    expect(middle()).toEqual(before);
    expect(camera.rushing).toBe(false);
  });

  it("does not happen with less motion", () => {
    const { camera, touch, leave, middle } = setup();
    camera.lessMotion = true;
    const before = middle();
    touch();
    leave({ x: 1000, y: 1000 });
    camera.update(0.1);
    expect(middle()).toEqual(before);
    camera.moveTo({ x: 5, z: 5 });
    camera.update(1 / 60);
    expect(way(middle(), { x: 5, z: 5 })).toBeLessThan(1e-9);
    expect(camera.moving).toBe(false);
  });
});

describe("limits", () => {
  it("stop the zoom softly and bring it back around the fingers", () => {
    for (const [from, to, limit, farthest] of [[40, 380, 4, 3.2], [380, 40, 14, 17.5]] as const) {
      const { camera, touch, drag, leave, settle } = setup();
      const fingers = (gap: number) => [{ x: 201 - gap / 2, y: 300 }, { x: 201 + gap / 2, y: 300 }];
      touch();
      for (let i = 0; i < 4; i++) drag(fingers(from), fingers(to));
      expect(Math.abs(Math.log(camera.tilesAcross / limit))).toBeGreaterThan(0.05);
      expect(Math.abs(Math.log(camera.tilesAcross / limit))).toBeLessThan(Math.abs(Math.log(farthest / limit)) + 1e-9);
      const spot = camera.pointAt(201, 300);
      leave();
      expect(settle()).toBeLessThan(1);
      expect(camera.tilesAcross).toBe(limit);
      // From far away, the island moves to the middle instead.
      if (limit === 4) expect(gap(camera.screenOf(spot), { x: 201, y: 300 })).toBeLessThan(1);
    }
  });

  it("zoom with one thumb around the touched spot", () => {
    const { camera, touch } = setup();
    const at = { x: 250, y: 600 };
    const spot = camera.pointAt(at.x, at.y);
    touch();
    for (let i = 0; i < 10; i++) camera.handle({ kind: "zoom", at, factor: 0.95 });
    expect(camera.tilesAcross).toBeCloseTo(5.5 / 0.95 ** 10);
    expect(gap(camera.screenOf(spot), at)).toBeLessThan(1e-6);
  });

  it("hold one finger back at the edge, and spring back behind it", () => {
    const { camera, touch, drag, leave, settle, middle } = setup();
    const edge = { x: AREA.minX, z: 0 };
    touch();
    drag([{ x: 20, y: 437 }], [{ x: 400, y: 437 }]);
    drag([{ x: 20, y: 437 }], [{ x: 400, y: 437 }]);
    expect(camera.screenOf(edge).x).toBeGreaterThan(402 * 0.4 + 20);
    expect(camera.screenOf(edge).x).toBeLessThan(402 * 0.75);
    leave();
    expect(settle()).toBeLessThan(1);
    // The rest of the width is sea.
    expect(camera.screenOf(edge).x).toBeCloseTo(402 * 0.4, 3);
    expect(middle().z).toBeCloseTo(0);
    const spot = camera.pointAt(300, 437);
    touch();
    drag([{ x: 300, y: 437 }], [{ x: 200, y: 437 }]);
    expect(gap(camera.screenOf(spot), { x: 200, y: 437 })).toBeLessThan(1e-6);
  });

  it("let a pinch near the coast follow the fingers, and bring the island back to the middle afterwards", () => {
    const { camera, touch, drag, leave, settle } = setup();
    const from = [{ x: 50, y: 700 }, { x: 350, y: 700 }], to = [{ x: 140, y: 700 }, { x: 260, y: 700 }];
    const spots = from.map(({ x, y }) => camera.pointAt(x, y));
    touch();
    drag(from, to);
    for (const i of [0, 1]) expect(gap(camera.screenOf(spots[i]!), to[i]!)).toBeLessThan(1e-6);
    leave();
    expect(settle()).toBeLessThan(1);
    expect(Math.abs(camera.screenOf({ x: 0, z: 0 }).y - 437)).toBeLessThan(120);
  });

  it("cannot be tricked by changing fingers again and again", () => {
    const { camera, touch, drag } = setup();
    touch();
    for (let i = 0; i < 50; i++) {
      drag([{ x: 20, y: 437 }], [{ x: 400, y: 437 }], 1);
      drag([{ x: 20, y: 400 }, { x: 60, y: 400 }], [{ x: 340, y: 400 }, { x: 380, y: 400 }], 1);
    }
    expect(camera.screenOf({ x: AREA.minX, z: 0 }).x).toBeLessThan(402 * 0.8);
  });
});

describe("a real island with bays", () => {
  for (const [height, covered] of [[874, [62, 34]], [681, [0, 0]], [874, [62, 437]], [681, [0, 340]]] as [number, [number, number]][]) {
    it(`is never lost on a screen of ${height} points with ${covered[1]} of them covered`, () => {
      for (const seed of [1, 2]) {
        const land = [...generateIsland(WORLDS[0]!, seed).tiles.values()].map(({ hex }) => toGround(hex, 1));
        const camera = createCamera({
          camera: new PerspectiveCamera(), screen: { clientWidth: 402, clientHeight: height }, tileWidth: TILE, land,
        });
        camera.cover(...covered);
        const free = { top: covered[0], bottom: height - covered[1] };
        const at = { x: 201, y: (free.top + free.bottom) / 2 };
        /** How many tiles have their middle in the free part of the screen, or at most `beside` tiles next to it. */
        const seen = (beside = 0) => land.filter(tile => {
          const { x, y } = camera.screenOf(tile);
          const points = (beside * 402) / camera.tilesAcross;
          return x > -points && x < 402 + points && y > free.top - points && y < free.bottom + points;
        }).length;
        const settle = () => { while (camera.moving) camera.update(1 / 30); };
        for (const across of [4, 5.5, 14]) {
          camera.handle({ kind: "down" });
          camera.handle({ kind: "zoom", at, factor: camera.tilesAcross / across });
          camera.handle({ kind: "up", at, speed: STILL });
          for (let turn = 0; turn < 16; turn++) {
            const x = Math.cos((turn / 8) * Math.PI), y = Math.sin((turn / 8) * Math.PI);
            camera.moveTo({ x: 0, z: 0 });
            settle();
            for (let i = 0; i < 6; i++) {
              camera.handle({ kind: "down" });
              camera.handle({ kind: "grab", fingers: [at] });
              camera.handle({ kind: "drag", fingers: [{ x: at.x + 300 * x, y: at.y + 300 * y }] });
              expect(seen(0.4), `seed ${seed}, ${across} across, direction ${turn}, finger down`).toBeGreaterThan(0);
              camera.handle({ kind: "up", at, speed: { x: 2500 * x, y: 2500 * y } });
              for (let picture = 0; picture < 6; picture++) camera.update(1 / 60);
            }
            settle();
            expect(seen(), `seed ${seed}, ${across} across, direction ${turn}, at rest`).toBeGreaterThan(3);
          }
        }
      }
    });
  }

  it("can be dragged across a bay without a jump", () => {
    const { camera, touch } = (() => {
      const land = [...generateIsland(WORLDS[0]!, 1).tiles.values()].map(({ hex }) => toGround(hex, 1));
      const camera = createCamera({
        camera: new PerspectiveCamera(), screen: { clientWidth: 402, clientHeight: 874 }, tileWidth: TILE, land,
      });
      return { camera, touch: () => camera.handle({ kind: "down" }) };
    })();
    touch();
    camera.handle({ kind: "zoom", at: MIDDLE, factor: 5.5 / 4 });
    for (let turn = 0; turn < 24; turn++) {
      const x = Math.cos((turn / 12) * Math.PI), y = Math.sin((turn / 12) * Math.PI);
      camera.handle({ kind: "grab", fingers: [MIDDLE] });
      for (let way = 0; way < 1200; way += 4) {
        const before = camera.pointAt(MIDDLE.x, MIDDLE.y);
        camera.handle({ kind: "drag", fingers: [{ x: MIDDLE.x + way * x, y: MIDDLE.y + way * y }] });
        expect(gap(camera.screenOf(before), MIDDLE)).toBeLessThan(8);
      }
    }
  });
});

describe("flights", () => {
  it("bring a spot to the middle, smoothly", () => {
    const { camera, settle, middle } = setup();
    const spot = { x: 6, y: 1, z: -5 };
    camera.moveTo(spot);
    const start = middle();
    camera.update(1 / 60);
    expect(way(start, middle())).toBeLessThan(0.05);
    expect(settle()).toBeLessThan(0.9);
    expect(gap(camera.screenOf(spot), MIDDLE)).toBeLessThan(0.5);
    expect(camera.moving).toBe(false);
  });

  it("end with a touch", () => {
    const { camera, touch, leave, middle } = setup();
    camera.moveTo({ x: 10, z: 0 });
    camera.update(0.2);
    expect(camera.rushing).toBe(false); // a touch is still a tap
    touch();
    leave();
    const before = middle();
    camera.update(0.5);
    expect(middle()).toEqual(before);
  });

  it("show a spot on the coast above an open sheet, and come back when it closes", () => {
    const { camera, settle, middle } = setup();
    const coast = { x: 3, z: AREA.maxZ };
    camera.moveTo(coast);
    settle();
    const before = middle();
    camera.cover(60, 437);
    expect(way(middle(), before)).toBeLessThan(1e-9); // opening alone does not move the map
    camera.keepVisible(coast);
    settle();
    const y = camera.screenOf(coast).y;
    expect(y).toBeGreaterThan(60);
    expect(y).toBeLessThan(437 - 90); // a tile of room above the sheet
    const shown = middle();
    camera.keepVisible(coast); // is visible already
    settle();
    expect(way(middle(), shown)).toBeLessThan(1e-9);
    camera.cover(60, 34);
    expect(way(middle(), shown)).toBeLessThan(1e-9);
    settle();
    expect(way(middle(), before)).toBeLessThan(1); // closed: as much sea as before
  });

  it("reach their goal even if a sheet opens or closes on the way", () => {
    const { camera, settle } = setup();
    camera.moveTo({ x: 5, z: 3 });
    camera.update(0.1);
    camera.cover(0, 437);
    settle();
    expect(gap(camera.screenOf({ x: 5, z: 3 }), { x: 201, y: 437 / 2 })).toBeLessThan(0.5);
  });
});

it("says when nothing changes, so that nothing is drawn", () => {
  const { camera, touch, leave } = setup();
  expect(camera.update(1 / 60)).toBe(false);
  touch();
  expect(camera.moving).toBe(true);
  expect(camera.update(1 / 60)).toBe(false);
  leave();
  expect(camera.moving).toBe(false);
  camera.moveTo({ x: 5, z: 0 });
  expect(camera.update(1 / 60)).toBe(true);
});
