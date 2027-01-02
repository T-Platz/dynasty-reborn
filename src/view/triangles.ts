import * as THREE from "three";

export type Point = readonly [x: number, y: number, z: number];

/** Neighbors compute their shared corners each for themselves. Rounded, they are the very same. */
const round = (value: number) => Math.round(value * 10000) / 10000;

/**
 * Collects flat triangles for one mesh with colors in the corners. Each corner keeps a note, from which its color
 * is made. So the colors can change later without building the mesh again, all of them or those of some parts.
 */
export class Triangles<Note> {
  private readonly points: number[] = [];
  private readonly notes: Note[] = [];
  /** The first corner of a part and the one after its last. */
  private readonly parts = new Map<string, [number, number]>();

  /**
   * A flat face, counterclockwise as seen from the front. It is cut into triangles that all start at the first
   * corner, and those with two corners in the same point are left out. One note for all corners, or one each.
   */
  add(face: Point[], note: Note | Note[]): void {
    const corners = face.map(point => point.map(round));
    const same = (a: number, b: number) => corners[a]!.every((value, axis) => value === corners[b]![axis]);
    for (let i = 2; i < corners.length; i += 1) {
      if (same(0, i - 1) || same(i - 1, i) || same(i, 0)) continue;
      for (const k of [0, i - 1, i]) {
        this.points.push(...corners[k]!);
        this.notes.push(Array.isArray(note) ? note[k]! : note);
      }
    }
  }

  /** What `build` adds can be painted again on its own, under this name. */
  part(name: string, build: () => void): void {
    const first = this.notes.length;
    build();
    this.parts.set(name, [first, this.notes.length]);
  }

  /** The finished mesh, and `paint` to color parts of it again. */
  mesh(colorOf: (note: Note, color: THREE.Color) => void, material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.points, 3));
    const colors = new THREE.Float32BufferAttribute(new Float32Array(this.points.length), 3);
    geometry.setAttribute("color", colors);
    geometry.computeVertexNormals();
    const color = new THREE.Color();
    const fill = (first: number, end: number) => {
      for (let i = first; i < end; i += 1) {
        colorOf(this.notes[i]!, color);
        colors.setXYZ(i, color.r, color.g, color.b);
      }
    };
    fill(0, this.notes.length);
    return {
      mesh: new THREE.Mesh(geometry, material),
      /** Names without a part are ignored. */
      paint: (names: Iterable<string>) => {
        for (const name of names) {
          const [first, end] = this.parts.get(name) ?? [0, 0];
          if (first === end) continue;
          fill(first, end);
          colors.addUpdateRange(first * 3, (end - first) * 3);
          colors.needsUpdate = true;
        }
      },
    };
  }
}

/** The material of everything that stands in the sun. */
export const matte = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });

/** A number from 0 to 1 that is always the same for the same whole numbers, such as the place of a tile. */
export function chance(a: number, b: number, c = 0): number {
  let hash = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c + 1, 1274126177);
  hash = Math.imul(hash ^ (hash >>> 13), 1103515245);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}
