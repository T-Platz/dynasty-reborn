import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { WORLDS } from "../data/worlds";
import { generateIsland } from "../island/generate";
import { createHighlights, type Layer } from "./highlight";
import { topOf } from "./sizes";

const island = generateIsland(WORLDS[0]!, 1);
const hexes = [...island.tiles.values()].map(tile => tile.hex);
const LAYERS: Layer[] = ["fits", "chosen", "range", "claim", "problem"];

function setup() {
  const highlights = createHighlights(island);
  const mesh = (layer: Layer) => highlights.group.getObjectByName(layer) as THREE.Mesh;
  /** The corners that are drawn. */
  const drawn = (layer: Layer) => {
    const { geometry, visible } = mesh(layer);
    return visible ? geometry.drawRange.count : 0;
  };
  return { ...highlights, mesh, drawn };
}

describe("highlights", () => {
  it("are one mesh for each layer, and an empty one is not drawn", () => {
    const { group, show, mesh, drawn } = setup();
    expect(group.children).toHaveLength(LAYERS.length);
    for (const layer of LAYERS) expect(mesh(layer).visible).toBe(false);
    show("range", hexes.slice(0, 3));
    expect(drawn("range")).toBe(3 * 18);
    for (const layer of LAYERS.filter(l => l !== "range")) expect(drawn(layer)).toBe(0);
    show("range", []);
    expect(drawn("range")).toBe(0);
  });

  it("are drawn one over the other, below everything else that is see-through", () => {
    const { mesh } = setup();
    const order = (["range", "fits", "claim", "problem", "chosen"] as const).map(layer => mesh(layer).renderOrder);
    expect(order).toEqual([-5, -4, -3, -2, -1]);
  });

  it("lie on top of their tiles and ignore what is not there", () => {
    const { show, mesh, drawn } = setup();
    const hill = [...island.tiles.values()].find(tile => tile.height === 2)!;
    show("chosen", [hill.hex, hill.hex, { q: 99, r: 0 }]);
    expect(drawn("chosen")).toBe(18);
    const position = mesh("chosen").geometry.getAttribute("position");
    for (let i = 0; i < 18; i += 1) expect(position.getY(i)).toBeCloseTo(topOf(hill) + 0.02, 5);
    // The triangles face up.
    const [a, b, c] = [0, 1, 2].map(i => new THREE.Vector3().fromBufferAttribute(position, i));
    expect(new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()).y).toBeCloseTo(1);
  });

  it("change 150 tiles in less than 2 ms", () => {
    const { show, drawn } = setup();
    let fastest = Infinity;
    for (let run = 0; run < 20; run += 1) {
      const began = performance.now();
      show("fits", hexes.slice(run % 2, (run % 2) + 150));
      fastest = Math.min(fastest, performance.now() - began);
    }
    expect(drawn("fits")).toBe(150 * 18);
    expect(fastest).toBeLessThan(2);
  });
});
