// All buildings on the island of seed 1: ?across=6 (tiles across the screen, 4 to 14) and ?at=1,0 (look at this tile).
// With ?town it is a town of 200 buildings on a larger island. A tap upgrades every building, to see it bounce.
import { BUILDINGS, type BuildingType } from "../src/data/buildings";
import { MILESTONES } from "../src/data/rules";
import { WORLDS } from "../src/data/worlds";
import { newRun } from "../src/economy/actions";
import type { Building } from "../src/economy/types";
import { fromGround, hexKey, toGround, type Hex } from "../src/grid/hex";
import { generateIsland } from "../src/island/generate";
import { buildable } from "../src/island/tile";
import { createStage } from "../src/kit/stage.js";
import { createBuildings } from "../src/view/buildings";
import { createCamera } from "../src/view/camera";
import { connectGestures } from "../src/view/gestures";
import { createIsland } from "../src/view/island";
import { TILE_RADIUS, TILE_WIDTH, topOf } from "../src/view/sizes";
import { SEA } from "../src/view/water";

const params = new URLSearchParams(location.search);
const town = params.has("town");
const across = Number(params.get("across") ?? 6);
const [q = 0, r = 0] = params.get("at")?.split(",").map(Number) ?? [];

// A town of 200 needs more room than a usual island has.
const world = WORLDS[0]!;
const empty = (patches: typeof world.rock) => ({ ...patches, share: 0 });
const island = generateIsland(
  town ? { ...world, tiles: 250, rock: empty(world.rock), forest: empty(world.forest), beach: empty(world.beach) } : world,
  1,
);

const building = (id: number, type: BuildingType, hex: Hex, level = 1): Building => ({ id, type, hex, level, yard: 0, boost: 0 });

/** All seven types next to each other, with three fields that touch and a house in each of its steps. */
const showcase: Building[] = ([
  ["farm", 0, -1],
  ["field", 1, -2],
  ["field", 0, -2],
  ["field", -1, -1],
  ["mill", 2, -1],
  ["mill", 2, 0],
  ["bakery", 1, 0],
  ["storehouse", -1, 0],
  ["marketplace", 0, 1],
  ["house", -2, 2, 1],
  ["house", -1, 2, MILESTONES.levels[0]!],
  ["house", 0, 2, MILESTONES.levels[1]!],
  ["house", 1, 1, MILESTONES.levels[2]!],
] as const).map(([type, x, y, level], i) => building(i + 1, type, { q: x, r: y }, level));

/** 200 buildings on the plains and hills near the middle, with fields in groups. */
function crowd(): Building[] {
  const kinds: BuildingType[] = ["house", "house", "field", "field", "field", "farm", "house", "mill", "bakery", "storehouse",
    "field", "field", "marketplace", "house", "mill", "bakery", "farm"];
  const free = [...island.tiles.values()].filter(buildable)
    .sort((a, b) => Math.hypot(a.hex.q + a.hex.r / 2, a.hex.r * 0.87) - Math.hypot(b.hex.q + b.hex.r / 2, b.hex.r * 0.87));
  return free.slice(0, 200).map(({ hex }, i) => {
    const type = kinds[i % kinds.length]!;
    return building(i + 1, type, hex, BUILDINGS[type].levels ? 1 + ((i * 7) % 60) : 1);
  });
}

let standing = town ? crowd() : showcase;
const run = newRun(island);
run.land = town ? [...island.tiles.values()].map(tile => tile.hex) : run.land;

const stage = createStage({ sky: SEA, fog: null as unknown as number[], shadowRadius: 40 });
const ground = createIsland(island);
ground.showLand(run.land);
const buildings = createBuildings(island);
// A second one only for a ghost, so that both kinds of it can be seen at once.
const refused = createBuildings(island);
stage.scene.add(ground.group, buildings.group, refused.group);

buildings.show(standing);
refused.show([]);
// The first mill works, the second one rests.
const busy = new Map(standing.map(({ id, type }) => [id, { running: type === "mill" && (town || id === 5) ? 1 : 0 }]));
buildings.setRunning(busy);
if (!town) {
  buildings.ghost("bakery", { q: -1, r: 1 }, { fits: true });
  refused.ghost("mill", { q: -2, r: 1 }, { fits: false });
}

const tiles = [...island.tiles.values()];
const camera = createCamera({
  camera: stage.camera,
  screen: stage.canvas,
  tileWidth: TILE_WIDTH,
  land: tiles.map(tile => toGround(tile.hex, TILE_RADIUS)),
  // Roughly: item 3.6 finds the tile under a finger properly.
  heightAt: (x, y) => {
    const spot = camera.pointAt(x, y, 0.6);
    return topOf(island.tiles.get(hexKey(fromGround(spot.x, spot.z, TILE_RADIUS))));
  },
});
// Start with the wished width, as if two fingers had zoomed there, then go to the wished tile.
const middle = { x: stage.canvas.clientWidth / 2, y: stage.canvas.clientHeight / 2 };
camera.handle({ kind: "down" });
camera.handle({ kind: "zoom", at: middle, factor: camera.tilesAcross / across });
camera.handle({ kind: "up", at: middle, speed: { x: 0, y: 0 } });
camera.lessMotion = true;
camera.moveTo({ ...toGround({ q, r }, TILE_RADIUS), y: 0.6 });
camera.update(3);
camera.lessMotion = false;

/** Time to add one building to the town, the fastest of 20 tries. */
function addTime(): number {
  const taken = new Set(standing.map(({ hex }) => hexKey(hex)));
  const hex = tiles.filter(buildable).find(tile => !taken.has(hexKey(tile.hex)))?.hex ?? tiles[0]!.hex;
  let best = Infinity;
  for (let i = 0; i < 20; i += 1) {
    const more = [...standing, building(1000 + i, "house", hex)];
    const start = performance.now();
    buildings.show(more);
    best = Math.min(best, performance.now() - start);
    buildings.show(standing);
  }
  return best;
}

const text = document.querySelector("p")!;
const { renderer, scene } = stage;
// Counted by hand, so that the shadows are part of the numbers.
renderer.info.autoReset = false;
function count() {
  renderer.info.reset();
  renderer.render(scene, stage.camera);
  const { calls, triangles } = renderer.info.render;
  return { calls, triangles };
}

let added = "";
let marked = true;
connectGestures(stage.canvas, gesture => {
  camera.handle(gesture);
  if (gesture.kind === "tap") {
    standing = standing.map(one => ({ ...one, level: one.level + 1 }));
    buildings.show(standing);
  }
}, () => camera.rushing);

let last = performance.now();
function report() {
  // Once more with and once without the buildings, to know their share.
  buildings.group.visible = refused.group.visible = false;
  const without = count();
  buildings.group.visible = refused.group.visible = true;
  const all = count();
  const lines = [
    `${standing.length} buildings, ${camera.tilesAcross.toFixed(1)} tiles across. Tap to upgrade all.`,
    `${all.triangles.toLocaleString("en-US")} triangles, ${all.calls} draw calls`,
    `Of these, buildings: ${(all.triangles - without.triangles).toLocaleString("en-US")} triangles, ${all.calls - without.calls} draw calls`,
  ];
  if (added) lines.push(added);
  text.textContent = lines.join("\n");
}

stage.renderer.setAnimationLoop(now => {
  const seconds = Math.min(Math.max(0, now - last) / 1000, 0.1);
  last = now;
  const moved = [camera.update(seconds), buildings.update(seconds), refused.update(seconds)].some(Boolean);
  const { clientWidth, clientHeight } = stage.canvas;
  const resized = stage.canvas.width !== Math.floor(clientWidth * renderer.getPixelRatio())
    || stage.canvas.height !== Math.floor(clientHeight * renderer.getPixelRatio());
  if (resized) renderer.setSize(clientWidth, clientHeight, false);
  if (moved || resized || marked) {
    report();
    marked = false;
  }
});

setTimeout(() => {
  if (town) added = `Adding one: ${addTime().toFixed(2)} ms`;
  marked = true;
}, 300);
// For pictures and checks.
Object.assign(window, { demo: { buildings, camera, addTime, get standing() { return standing; } } });
