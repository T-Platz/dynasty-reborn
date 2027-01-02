import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createInstances, type Copy } from "./instances";

const shape = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshBasicMaterial();
const at = (x: number, z = 0) => new THREE.Matrix4().makeTranslation(x, 0, z);

/** Where the copies are, as `x,z`, in any order. */
function places(mesh: THREE.InstancedMesh): string[] {
  const matrix = new THREE.Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    return `${matrix.elements[12]},${matrix.elements[14]}`;
  }).sort();
}

/** As three.js does before it decides whether the mesh is on the screen. */
function sphere(mesh: THREE.InstancedMesh): THREE.Sphere {
  if (mesh.boundingSphere === null) mesh.computeBoundingSphere();
  return mesh.boundingSphere!;
}

describe("many copies of one shape", () => {
  it("adds, moves and removes them", () => {
    const instances = createInstances(shape, material);
    const { mesh } = instances;
    expect([mesh.count, mesh.visible]).toEqual([0, false]);

    const [a, , c] = [1, 2, 3].map(x => instances.add(at(x)));
    expect([mesh.count, mesh.visible]).toEqual([3, true]);
    expect(places(mesh)).toEqual(["1,0", "2,0", "3,0"]);
    instances.move(c!, at(4));
    instances.remove(a!);
    expect(places(mesh)).toEqual(["2,0", "4,0"]);
    // The copy that filled the gap is still the same one.
    instances.move(c!, at(5));
    expect(places(mesh)).toEqual(["2,0", "5,0"]);
  });

  it("keeps the numbers on the graphics card up to date", () => {
    const instances = createInstances(shape, material);
    const before = instances.mesh.instanceMatrix.version;
    instances.add(at(1));
    expect(instances.mesh.instanceMatrix.version).toBeGreaterThan(before);
  });

  it("knows where its copies are after they were added and moved", () => {
    const instances = createInstances(shape, material);
    const copy = instances.add(at(0));
    expect(sphere(instances.mesh).radius).toBeLessThan(2);
    instances.move(copy, at(40));
    expect(sphere(instances.mesh).containsPoint(new THREE.Vector3(40, 0, 0))).toBe(true);
    instances.add(at(-40, 30));
    for (const x of [new THREE.Vector3(40, 0, 0), new THREE.Vector3(-40, 0, 30)]) {
      expect(sphere(instances.mesh).containsPoint(x)).toBe(true);
    }
  });

  it("frees the old numbers when it needs more room", () => {
    const instances = createInstances(shape, material);
    let freed = 0;
    instances.mesh.addEventListener("dispose", () => (freed += 1));
    for (let i = 0; i < 100; i += 1) instances.add(at(i));
    expect(freed).toBeGreaterThan(0);
    expect(places(instances.mesh)).toHaveLength(100);
    expect(new Set(places(instances.mesh)).size).toBe(100);
  });

  it("matches a simple list through many random steps", () => {
    const instances = createInstances(shape, material);
    const model: { copy: Copy; x: number }[] = [];
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let step = 0; step < 2000; step += 1) {
      const kind = random(10);
      const x = random(1000);
      if (kind < 4 || model.length === 0) model.push({ copy: instances.add(at(x)), x });
      else if (kind < 6) {
        const chosen = model[random(model.length)]!;
        chosen.x = x;
        instances.move(chosen.copy, at(x));
      } else instances.remove(model.splice(random(model.length), 1)[0]!.copy);
      expect(places(instances.mesh)).toEqual(model.map(one => `${one.x},0`).sort());
    }
  });
});
