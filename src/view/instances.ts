// Many copies of one shape in one draw call, which can be added, moved and removed while the game runs.
import * as THREE from "three";

/** One copy. Only these functions know what is inside. */
export interface Copy {
  at: number;
}

const FIRST_ROOM = 8;

export function createInstances(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const mesh = new THREE.InstancedMesh(geometry, material, FIRST_ROOM);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  /** By their place in the mesh, without gaps. */
  const copies: Copy[] = [];

  function changed(): void {
    mesh.count = copies.length;
    mesh.visible = copies.length > 0;
    mesh.instanceMatrix.needsUpdate = true;
    // Three.js measures them again before it next asks whether the mesh is on the screen.
    mesh.boundingSphere = null;
    mesh.boundingBox = null;
  }
  changed();

  function write(at: number, matrix: THREE.Matrix4): void {
    mesh.setMatrixAt(at, matrix);
    changed();
  }

  /** Twice the room. The old numbers must leave the graphics card, which the mesh does on `dispose`. */
  function grow(): void {
    const bigger = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.array.length * 2), 16);
    bigger.array.set(mesh.instanceMatrix.array);
    bigger.setUsage(THREE.DynamicDrawUsage);
    mesh.dispose();
    mesh.instanceMatrix = bigger;
  }

  return {
    mesh,
    add(matrix: THREE.Matrix4): Copy {
      if (copies.length === mesh.instanceMatrix.count) grow();
      const copy = { at: copies.length };
      copies.push(copy);
      write(copy.at, matrix);
      return copy;
    },
    move: (copy: Copy, matrix: THREE.Matrix4) => write(copy.at, matrix),
    /** The last copy takes its place. A copy must not be removed twice. */
    remove(copy: Copy): void {
      const last = copies.pop()!;
      if (last !== copy) {
        const { array } = mesh.instanceMatrix;
        array.copyWithin(copy.at * 16, last.at * 16, last.at * 16 + 16);
        last.at = copy.at;
        copies[copy.at] = last;
      }
      changed();
    },
    dispose: () => void mesh.dispose(),
  };
}
