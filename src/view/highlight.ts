// Marks painted onto the tiles, in five layers. Each is one mesh and so one draw call, and costs nothing while empty.
// A layer is told apart by its pattern as much as by its color, and several may lie on the same tile:
//
//   range    a soft light wash with six dots at the corners
//   fits     a lit patch with a plus: build here
//   claim    a dashed frame with pegs, as one stakes out land
//   problem  a zigzag frame
//   chosen   a broad solid frame around all the others
import * as THREE from "three";
import { hexKey, type Hex } from "../grid/hex";
import type { Island, Tile } from "../island/types";
import { tileShape } from "./shape";

export type Layer = "fits" | "chosen" | "range" | "claim" | "problem";

/** From the bottom up. `rim` surrounds every stroke, so that it stands out on light and on dark ground. */
const LOOKS: { layer: Layer; color: string; rim: string }[] = [
  { layer: "range", color: "#3a9ae0", rim: "#f4fbff" },
  { layer: "fits", color: "#fbffd6", rim: "#2f5210" },
  { layer: "claim", color: "#ffc93c", rim: "#4a2a10" },
  { layer: "problem", color: "#e8371f", rim: "#fff3d6" },
  { layer: "chosen", color: "#fffaf0", rim: "#3a2212" },
];

/** Above the ground, too little to be seen, enough that the two never flicker. */
const LIFT = 0.02;
/** A tile is a fan of six triangles. */
const CORNERS = 18;

// A mark is drawn on a regular hexagon with a corner radius of 1, which is then laid onto the flat top of a tile.
const VERTEX = `
  attribute vec2 mark;
  varying vec2 at;
  void main() {
    at = mark;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = `
  uniform vec3 color;
  uniform vec3 rim;
  varying vec2 at;

  // 1 inside a shape, 0 outside, soft over one pixel. 'away' is the signed distance from its border.
  float inside(float away, float pixel) {
    return clamp(0.5 - away / pixel, 0.0, 1.0);
  }
  float frame(float d, float middle, float half_width) {
    return abs(d - middle) - half_width;
  }

  void main() {
    float pixel = length(fwidth(at)) * 0.7;
    // The side of the hexagon that is nearest: 'd' is 0 in the middle and 1 on the sides, 't' runs along the side.
    vec2 side = vec2(1.0, 0.0);
    if (abs(dot(at, vec2(0.5, 0.866))) > abs(dot(at, side))) side = vec2(0.5, 0.866);
    if (abs(dot(at, vec2(-0.5, 0.866))) > abs(dot(at, side))) side = vec2(-0.5, 0.866);
    float d = abs(dot(at, side)) / 0.866;
    float t = abs(dot(at, vec2(-side.y, side.x)));

    float away;
    float fill = 0.0;
    vec3 wash = color;
  #if PATTERN == 0
    // A dot toward every corner, inside the frame of "chosen", and a light wash over the whole top.
    away = length(vec2((d - 0.62) * 0.866, t - 0.31)) - 0.08;
    fill = 0.34 * inside((d - 0.95) * 0.866, pixel);
    wash = rim;
  #elif PATTERN == 1
    away = min(max(abs(at.x) - 0.3, abs(at.y) - 0.08), max(abs(at.y) - 0.3, abs(at.x) - 0.08));
    fill = 0.4 * inside((d - 0.76) * 0.866, pixel);
  #elif PATTERN == 2
    // Two dashes on every side, and a round peg on every corner.
    float dashes = max(frame(d, 0.69, 0.05), abs(t - 0.15) - 0.08);
    float peg = length(vec2((d - 0.69) * 0.866, t - 0.345)) - 0.09;
    away = min(dashes, peg);
  #elif PATTERN == 3
    // Four teeth on every side.
    float teeth = abs(fract(t / max(d, 0.01) * 4.0) * 2.0 - 1.0);
    away = frame(d, 0.64 + 0.13 * teeth, 0.065) * 0.7;
    fill = 0.14 * inside((d - 0.72) * 0.866, pixel);
  #else
    away = frame(d, 0.9, 0.06) * 0.866;
    fill = 0.2 * inside((d - 0.9) * 0.866, pixel);
  #endif

    float stroke = inside(away, pixel);
    float edge = inside(away - 0.045, pixel);
    float alpha = max(edge, fill);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(mix(mix(wash, rim, edge), color, stroke), alpha);
    #include <colorspace_fragment>
  }
`;

/** The corners of the regular hexagon, corner `k` at -60k - 30 degrees, as in shape.ts. */
const HEXAGON = Array.from({ length: 6 }, (_, k) => {
  const angle = ((-60 * k - 30) * Math.PI) / 180;
  return [Math.cos(angle), Math.sin(angle)] as const;
});
/** The order of the corners in the six triangles of a tile. -1 is the middle. */
const FAN = Array.from({ length: 6 }, (_, i) => [-1, (i + 5) % 6, i]).flat();

/** The flat top of one tile, a little lifted. */
function fan(island: Island, tile: Tile): Float32Array {
  const { middle, top, corners } = tileShape(island, tile);
  return new Float32Array(FAN.flatMap(k => {
    const [x, y, z] = k < 0 ? [middle.x, top, middle.z] as const : corners[k]!.inner;
    return [x, y + LIFT, z];
  }));
}

export interface Highlights {
  group: THREE.Group;
  /** These tiles carry the mark of this layer, and no others. Tiles that are not on the island are ignored. */
  show(layer: Layer, hexes: Hex[]): void;
  /** Frees the memory on the graphics card. */
  dispose(): void;
}

export function createHighlights(island: Island): Highlights {
  const fans = new Map([...island.tiles].map(([key, tile]) => [key, fan(island, tile)]));
  const marks = new Float32Array(FAN.flatMap(k => (k < 0 ? [0, 0] : HEXAGON[k]!)));

  const layers = new Map(LOOKS.map(({ layer, color, rim }, order) => {
    // Room for every tile of the island, made once. `show` only writes into it.
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(fans.size * CORNERS * 3), 3);
    position.setUsage(THREE.DynamicDrawUsage);
    const mark = new Float32Array(fans.size * marks.length);
    for (let i = 0; i < fans.size; i += 1) mark.set(marks, i * marks.length);
    geometry.setAttribute("position", position);
    geometry.setAttribute("mark", new THREE.BufferAttribute(mark, 2));
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      defines: { PATTERN: order },
      uniforms: { color: { value: new THREE.Color(color) }, rim: { value: new THREE.Color(rim) } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = layer;
    // Below 0, so that whatever else is see-through, such as the ghost of a building, is drawn over the marks.
    mesh.renderOrder = order - LOOKS.length;
    // The bounds would have to be computed anew with every change.
    mesh.frustumCulled = false;
    mesh.visible = false;
    return [layer, mesh] as const;
  }));

  const group = new THREE.Group();
  group.add(...layers.values());

  return {
    group,
    show(layer, hexes) {
      const mesh = layers.get(layer)!;
      const position = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      let count = 0;
      for (const key of new Set(hexes.map(hexKey))) {
        const tile = fans.get(key);
        if (tile) position.array.set(tile, CORNERS * 3 * count++);
      }
      mesh.visible = count > 0;
      mesh.geometry.setDrawRange(0, count * CORNERS);
      if (!count) return;
      position.clearUpdateRanges();
      position.addUpdateRange(0, count * CORNERS * 3);
      position.needsUpdate = true;
    },
    dispose() {
      for (const mesh of layers.values()) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
