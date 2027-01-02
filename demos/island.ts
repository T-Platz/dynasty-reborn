// The island alone: ?seed=1 (to 5), ?across=6 (tiles across the screen), ?claimed=8 (tiles beyond the start area)
// and ?at=3,-2 (look at this tile). A tap shows the next seed.
import * as THREE from "three";
import { WORLDS } from "../src/data/worlds";
import { newRun } from "../src/economy/actions";
import { claimableTiles } from "../src/economy/placement";
import { distance, toGround } from "../src/grid/hex";
import { generateIsland } from "../src/island/generate";
import { createStage } from "../src/kit/stage.js";
import { createIsland, type IslandView } from "../src/view/island";
import { TILE_RADIUS, TILE_WIDTH } from "../src/view/sizes";
import { SEA } from "../src/view/water";

const params = new URLSearchParams(location.search);
const number = (name: string, normal: number) => Number(params.get(name) ?? normal);
const across = number("across", 6);
const claimed = number("claimed", 0);
const [q = 0, r = 0] = params.get("at")?.split(",").map(Number) ?? [];

// The camera is only for this page. No fog: from this far it would wash out the whole picture.
const stage = createStage({ sky: SEA, fog: null as unknown as number[], shadowRadius: 40 });
// The same narrow lens and angle as the camera of the game: looking down at 48 degrees.
const LENS = 18;
const DOWN = (48 * Math.PI) / 180;
const target = new THREE.Vector3(toGround({ q, r }, TILE_RADIUS).x, 0.6, toGround({ q, r }, TILE_RADIUS).z);
stage.camera.fov = LENS;
stage.camera.near = 1;

const text = document.querySelector("p")!;
let seed = number("seed", 1);
let island: IslandView | undefined;

function show(): void {
  if (island) {
    stage.scene.remove(island.group);
    island.dispose();
  }
  const ground = generateIsland(WORLDS[0]!, seed);
  island = createIsland(ground);
  const run = newRun(ground);
  for (let i = 0; i < claimed; i += 1) {
    const middle = { q: 0, r: 0 };
    const [next] = claimableTiles(ground, run).sort((a, b) => distance(a, middle) - distance(b, middle));
    if (next) run.land.push(next);
  }
  island.showLand(run.land);
  stage.scene.add(island.group);
}

// Counted by hand, so that the shadows are part of the numbers.
stage.renderer.info.autoReset = false;
stage.onFrame(() => {
  const away = (across * TILE_WIDTH) / 2 / (Math.tan((LENS * Math.PI) / 360) * stage.camera.aspect);
  stage.camera.position.set(target.x, target.y + away * Math.sin(DOWN), target.z + away * Math.cos(DOWN));
  stage.camera.lookAt(target);
  const { calls, triangles } = stage.renderer.info.render;
  stage.renderer.info.reset();
  text.textContent = `Seed ${seed}, ${across} tiles across. Tap for the next island.
${triangles.toLocaleString("en-US")} triangles, ${calls} draw calls`;
});

stage.canvas.addEventListener("click", () => {
  seed = (seed % 5) + 1;
  show();
});
show();
stage.start();
