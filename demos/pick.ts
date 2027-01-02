// From finger to tile, marks on tiles and two modes, on a real island with the real camera.
// A tap marks the tile and names it, a hold shows a growing range. "Claim land" is a second mode.
//
//   ?show=fits,range,claim,problem,chosen (or all)   these layers, as in a real town
//   ?everywhere                                      the layers of ?show on all tiles of a mixed patch, to judge them
//   ?across=14  ?at=2,2  ?seed=1                     tiles across the screen, the tile to look at, the island
//   ?quick                                           a coarse picture, for checks/pick.mjs
import * as THREE from "three";
import { WORLDS } from "../src/data/worlds";
import { newRun } from "../src/economy/actions";
import { claimable, claimableTiles, fittingTiles } from "../src/economy/placement";
import { hexKey, tilesWithin, type Hex } from "../src/grid/hex";
import { generateIsland } from "../src/island/generate";
import { createStage } from "../src/kit/stage.js";
import { createCamera, type IslandCamera } from "../src/view/camera";
import { connectGestures } from "../src/view/gestures";
import { createHighlights, type Layer } from "../src/view/highlight";
import { createIsland } from "../src/view/island";
import { createModes, type MakeMode } from "../src/view/modes";
import { createPicker } from "../src/view/pick";
import { TILE_WIDTH } from "../src/view/sizes";
import { SEA } from "../src/view/water";

const params = new URLSearchParams(location.search);
const LAYERS: Layer[] = ["fits", "chosen", "range", "claim", "problem"];
const asked = params.get("show")?.split(",") ?? [];
const shown = new Set(LAYERS.filter(layer => asked.includes(layer) || asked.includes("all")));
const [q = 0, r = 0] = params.get("at")?.split(",").map(Number) ?? [];
const at = { q, r };

const island = generateIsland(WORLDS[0]!, Number(params.get("seed") ?? 1));
const run = newRun(island);
const onIsland = (hexes: Hex[]) => hexes.filter(hex => island.tiles.has(hexKey(hex)));

// No fog: from as far as this camera stands, it would wash out the whole picture.
const stage = createStage({ sky: SEA, fog: null as unknown as number[], shadowRadius: 40 });
const ground = createIsland(island);
ground.showLand(run.land);
const highlights = createHighlights(island);
stage.scene.add(ground.group, highlights.group);

const picker = createPicker(island, () => camera);
const camera: IslandCamera = createCamera({
  camera: stage.camera, screen: stage.canvas, tileWidth: TILE_WIDTH, land: picker.land, heightAt: picker.heightAt,
});

// Where a building would stand on a tile with a problem, so that the mark has to show around something.
const houses = new THREE.Group();
const walls = new THREE.BoxGeometry(1.4, 0.9, 1.2).translate(0, 0.45, 0);
const roof = new THREE.ConeGeometry(1.15, 0.8, 4).rotateY(Math.PI / 4).translate(0, 1.3, 0);
const wallColor = new THREE.MeshStandardMaterial({ color: "#f1e2c3", flatShading: true });
const roofColor = new THREE.MeshStandardMaterial({ color: "#8c2f39", flatShading: true });
stage.scene.add(houses);

// What the five layers show: like a town that is being played, or everywhere on a mixed patch.
const own = run.land.map(hex => island.tiles.get(hexKey(hex))!);
const plains = own.filter(tile => tile.height === 1 && tile.cover === "none");
const troubled = [plains[3]!, plains[7]!, own.find(tile => tile.height === 2)!].map(tile => tile.hex);
const EXAMPLES: Record<Layer, () => Hex[]> = {
  fits: () => fittingTiles(island, run, "house").filter(hex => !troubled.some(t => hexKey(t) === hexKey(hex))),
  range: () => onIsland(tilesWithin(troubled[0]!, 2)),
  claim: () => claimableTiles(island, run),
  problem: () => troubled,
  chosen: () => [troubled[0]!],
};
const patch = onIsland(tilesWithin(at, 3));
const everywhere = params.has("everywhere");

function showLayers(): void {
  for (const layer of LAYERS) highlights.show(layer, !shown.has(layer) ? [] : everywhere ? patch : EXAMPLES[layer]());
  houses.clear();
  if (shown.has("problem") && !everywhere) {
    for (const hex of troubled) {
      const { x, y, z } = picker.spotOf(hex);
      const house = new THREE.Group();
      house.add(new THREE.Mesh(walls, wallColor), new THREE.Mesh(roof, roofColor));
      house.position.set(x, y, z);
      houses.add(house);
    }
  }
}

let marked = true;
const text = document.querySelector("p")!;
const say = (line: string) => {
  text.textContent = line;
  marked = true;
};
function describe(hex: Hex): string {
  const tile = island.tiles.get(hexKey(hex))!;
  const kind = ["coast", "plain", "hill"][tile.height]!;
  const yours = run.land.some(land => hexKey(land) === hexKey(hex));
  return `Tile ${hex.q}, ${hex.r}: ${kind}${tile.cover === "none" ? "" : ` with ${tile.cover}`}\n${yours ? "Your land" : "Unclaimed land"}`;
}

const button = (id: string) => document.querySelector<HTMLButtonElement>(`#${id}`)!;
const row = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!;

const lookMode: MakeMode = () => {
  showLayers();
  row("layers").hidden = false;
  row("look").hidden = false;
  return {
    tap(hex) {
      highlights.show("chosen", hex ? [hex] : []);
      highlights.show("range", []);
      say(hex ? describe(hex) : "The sea");
    },
    // The range grows while the finger stays, and goes when it leaves.
    hold(hex, seconds, stage) {
      const held = stage === "start" || stage === "on";
      highlights.show("chosen", stage === "lost" ? [] : [hex]);
      highlights.show("range", held ? onIsland(tilesWithin(hex, 1 + Math.floor(seconds))) : []);
      say(stage === "lost" ? "Tap a tile" : `${describe(hex)}\nHeld for ${seconds.toFixed(1)} s`);
    },
    leave() {
      for (const layer of LAYERS) highlights.show(layer, []);
      houses.clear();
      row("layers").hidden = true;
      row("look").hidden = true;
    },
  };
};

const claimMode: MakeMode = done => {
  let chosen: Hex | null = null;
  const confirm = button("confirm");
  const choose = (hex: Hex | null) => {
    chosen = hex;
    highlights.show("chosen", hex ? [hex] : []);
    confirm.disabled = !hex;
  };
  highlights.show("claim", claimableTiles(island, run));
  row("claiming").hidden = false;
  say("Tap a tile with a dashed frame");
  button("done").onclick = done;
  confirm.onclick = () => {
    if (!chosen) return;
    run.land.push(chosen);
    ground.showLand(run.land);
    say(`${describe(chosen)}\nClaimed`);
    choose(null);
    highlights.show("claim", claimableTiles(island, run));
  };
  return {
    tap(hex) {
      const check = hex && claimable(island, run, hex);
      choose(check?.ok ? hex : null);
      say(!hex ? "The sea" : check?.ok ? describe(hex) : `${describe(hex)}\nCannot be claimed: ${check && !check.ok && check.why}`);
    },
    leave() {
      choose(null);
      highlights.show("claim", []);
      row("claiming").hidden = true;
      say("Tap a tile");
    },
  };
};

say("Tap a tile");
const modes = createModes(lookMode, picker.tileAt);
button("claim").onclick = () => modes.start(claimMode);

for (const layer of LAYERS) {
  const toggle = document.createElement("button");
  toggle.textContent = layer[0]!.toUpperCase() + layer.slice(1);
  toggle.setAttribute("aria-pressed", String(shown.has(layer)));
  toggle.onclick = () => {
    if (!shown.delete(layer)) shown.add(layer);
    toggle.setAttribute("aria-pressed", String(shown.has(layer)));
    showLayers();
    marked = true;
  };
  row("layers").append(toggle);
}

let taps = 0;
let lastTap: Hex | null = null;
connectGestures(stage.canvas, gesture => {
  camera.handle(gesture);
  if (gesture.kind === "tap") {
    lastTap = picker.tileAt(gesture.at.x, gesture.at.y);
    taps += 1;
  }
  modes.gesture(gesture);
}, () => camera.rushing);

// The bars cover a part of the island.
camera.cover(text.getBoundingClientRect().bottom, stage.canvas.clientHeight - document.querySelector("footer")!.getBoundingClientRect().top);
camera.update(0);
const across = Number(params.get("across") ?? camera.tilesAcross);
camera.handle({ kind: "down" });
camera.handle({ kind: "zoom", at: { x: 201, y: 437 }, factor: camera.tilesAcross / across });
camera.handle({ kind: "up", at: { x: 201, y: 437 }, speed: { x: 0, y: 0 } });
camera.lessMotion = true;
camera.moveTo(picker.spotOf(at));
camera.update(1);
camera.lessMotion = false;

// Draws only when something has changed. The loop of the kit draws all the time.
const { renderer, scene } = stage;
if (params.has("quick")) renderer.setPixelRatio(0.5);
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
let drawn = 0;
let last = performance.now();
renderer.setAnimationLoop(now => {
  const moved = camera.update(Math.min(Math.max(0, now - last) / 1000, 0.1));
  last = now;
  const { clientWidth, clientHeight } = stage.canvas;
  const resized = stage.canvas.width !== Math.floor(clientWidth * renderer.getPixelRatio())
    || stage.canvas.height !== Math.floor(clientHeight * renderer.getPixelRatio());
  if (resized) renderer.setSize(clientWidth, clientHeight, false);
  if (!moved && !resized && !marked) return;
  renderer.render(scene, stage.camera);
  marked = false;
  drawn += 1;
});

// For checks/pick.mjs.
Object.assign(window, {
  demo: {
    camera, picker, island,
    get taps() { return taps; },
    get own() { return run.land.map(hexKey); },
    get free() { return claimableTiles(island, run).map(hexKey); },
    get tapped() { return lastTap && hexKey(lastTap); },
    get drawn() { return drawn; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  },
});
