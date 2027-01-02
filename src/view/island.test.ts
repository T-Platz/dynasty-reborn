import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { WORLDS } from "../data/worlds";
import { generateIsland } from "../island/generate";
import { createIsland } from "./island";
import { SEA_LEVEL } from "./sizes";

const islands = Array.from({ length: 20 }, (_, seed) => generateIsland(WORLDS[0]!, seed));

const meshes = (view: ReturnType<typeof createIsland>) =>
  Object.fromEntries(view.group.children.map(child => [child.name, child as THREE.Mesh]));
const values = (mesh: THREE.Mesh, name: string) => Array.from(mesh.geometry.getAttribute(name).array);

/**
 * Sides of triangles above the water that no other triangle has as well, corner for corner, in the opposite
 * direction. There the graphics card may leave a gap, also where two shorter sides lie along a longer one.
 */
function open(mesh: THREE.Mesh): string[] {
  const position = mesh.geometry.getAttribute("position");
  const corner = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)];
  const balance = new Map<string, number>();
  for (let first = 0; first < position.count; first += 3) {
    for (let k = 0; k < 3; k += 1) {
      const [a, b] = [corner(first + k), corner(first + ((k + 1) % 3))];
      if (Math.max(a[1]!, b[1]!) <= SEA_LEVEL) continue;
      const way = `${a} ${b}` < `${b} ${a}` ? 1 : -1;
      const side = way > 0 ? `${a} ${b}` : `${b} ${a}`;
      balance.set(side, (balance.get(side) ?? 0) + way);
    }
  }
  return [...balance].filter(([, count]) => count !== 0).map(([side]) => side);
}

describe("the island in 3D", () => {
  it("has no gaps above the water", () => {
    for (const island of islands.slice(0, 5)) {
      expect(open(meshes(createIsland(island)).land!), `seed ${island.seed}`).toEqual([]);
    }
  });

  it("stays within 15,000 triangles and 5 draw calls, shadows included", () => {
    for (const island of islands) {
      const parts = createIsland(island).group.children as THREE.Mesh[];
      // A mesh that casts a shadow is drawn twice.
      const drawn = parts.flatMap(mesh => (mesh.castShadow ? [mesh, mesh] : [mesh]));
      const triangles = drawn.reduce((sum, mesh) => sum + mesh.geometry.getAttribute("position").count / 3, 0);
      expect(drawn.length).toBeLessThanOrEqual(5);
      expect(triangles, `seed ${island.seed}`).toBeLessThanOrEqual(15_000);
    }
  });

  it("changes only colors when land is claimed", () => {
    const island = islands[1]!;
    const view = createIsland(island);
    const { land, decor } = meshes(view);
    const before = [values(land!, "position"), values(decor!, "position")];
    const colors = [values(land!, "color"), values(decor!, "color")];

    view.showLand([...island.tiles.values()].map(tile => tile.hex));
    expect([values(land!, "position"), values(decor!, "position")]).toEqual(before);
    expect(values(land!, "color")).not.toEqual(colors[0]);
    expect(values(decor!, "color")).not.toEqual(colors[1]);

    view.showLand(island.start);
    expect([values(land!, "color"), values(decor!, "color")]).toEqual(colors);

    // One tile more: the colors are the same as on an island that shows this land from the start.
    const more = [...island.start, ...[...island.tiles.values()].map(tile => tile.hex).slice(30, 60)];
    const fresh = createIsland(island);
    fresh.showLand(more);
    for (const hex of more) view.showLand([...island.start, hex]);
    view.showLand(more);
    expect(values(land!, "color")).toEqual(values(meshes(fresh).land!, "color"));
    expect(values(decor!, "color")).toEqual(values(meshes(fresh).decor!, "color"));

    // A damaged save may name a tile that is not there.
    view.showLand([...more, { q: 999, r: 0 }]);
    expect(values(land!, "color")).toEqual(values(meshes(fresh).land!, "color"));
  });
});
