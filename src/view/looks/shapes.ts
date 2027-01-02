// Simple solids with colors in the corners, from which the looks of the buildings are put together.
import * as THREE from "three";
import { Triangles, type Point } from "../triangles";

/** With tone mapping and this light, every color comes out lighter than it is written here. */
export const COLORS = {
  cream: "#d6bf8e",
  timber: "#3f2616",
  wood: "#7a4524",
  plank: "#a06a35",
  roof: "#932a24",
  darkRoof: "#6e1f2a",
  brown: "#6e3a1e",
  thatch: "#8c6b2e",
  hay: "#e0b428",
  wheat: ["#d7a516", "#cb950f", "#e0b325"],
  soil: "#80521f",
  stubble: "#a87a1c",
  stone: "#8d877c",
  darkStone: "#625d55",
  paving: "#b3a489",
  brick: "#a8482a",
  slate: "#3f4d63",
  window: "#2d4258",
  cloth: "#eee2c2",
  red: "#b02a22",
  blue: "#23598f",
  yellow: "#dd960c",
  bread: "#c4741a",
  crust: "#ecb458",
  leaf: "#2f6f1f",
  water: "#2d7fa6",
  wool: "#e9e2d2",
};

export interface Tool {
  /** A flat face, counterclockwise as seen from the front. */
  face(points: Point[], color: string): void;
  /** What `build` adds is turned and then moved here. */
  at(x: number, y: number, z: number, turn: number, build: () => void): void;
  /** A box without a bottom. `x` and `z` are its middle, `y` is where it begins. */
  box(x: number, y: number, z: number, width: number, height: number, depth: number, color: string): void;
  /**
   * A roof whose ridge runs from left to right, over walls of `wallWidth` that it overhangs. `profile` leads from
   * the front eave to the ridge, each point as distance from the middle and height. The back mirrors it.
   */
  roof(width: number, wallWidth: number, profile: [z: number, y: number][], color: string, wall: string): void;
  /** A round solid that may get narrower toward its top, with a lid. */
  round(x: number, y: number, z: number, radius: number, topRadius: number, height: number, sides: number, color: string, lid?: string): void;
  /** A lumpy ball, for bread, sacks and bushes. A `smooth` one has four times the triangles. */
  blob(x: number, y: number, z: number, radiusX: number, radiusY: number, radiusZ: number, color: string, smooth?: boolean): void;
}

const [BALL, SMOOTH_BALL] = [0, 1].map(detail => new THREE.IcosahedronGeometry(1, detail).getAttribute("position"));

export function sculpt(build: (tool: Tool) => void): THREE.BufferGeometry {
  const triangles = new Triangles<string>();
  /** From the innermost outward. */
  let place = (point: Point): Point => point;

  const tool: Tool = {
    face: (points, color) => triangles.add(points.map(place), color),
    at(x, y, z, turn, inner) {
      const outer = place;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      place = ([px, py, pz]) => outer([x + px * cos + pz * sin, y + py, z - px * sin + pz * cos]);
      inner();
      place = outer;
    },
    box(x, y, z, width, height, depth, color) {
      const [l, r, b, t, back, front] = [x - width / 2, x + width / 2, y, y + height, z - depth / 2, z + depth / 2];
      tool.face([[l, t, back], [l, t, front], [r, t, front], [r, t, back]], color);
      tool.face([[l, b, front], [r, b, front], [r, t, front], [l, t, front]], color);
      tool.face([[r, b, back], [l, b, back], [l, t, back], [r, t, back]], color);
      tool.face([[r, b, front], [r, b, back], [r, t, back], [r, t, front]], color);
      tool.face([[l, b, back], [l, b, front], [l, t, front], [l, t, back]], color);
    },
    roof(width, wallWidth, profile, color, wall) {
      const [l, r] = [-width / 2, width / 2];
      for (let i = 1; i < profile.length; i += 1) {
        const [[z0, y0], [z1, y1]] = [profile[i - 1]!, profile[i]!];
        tool.face([[l, y0, z0], [r, y0, z0], [r, y1, z1], [l, y1, z1]], color);
        tool.face([[r, y0, -z0], [l, y0, -z0], [l, y1, -z1], [r, y1, -z1]], color);
      }
      for (const side of [-1, 1]) {
        const x = (side * wallWidth) / 2;
        const back = profile.slice(0, -1).reverse().map(([z, y]): Point => [x, y, -z]);
        const end = [...profile.map(([z, y]): Point => [x, y, z]), ...back];
        tool.face(side > 0 ? end : end.reverse(), wall);
      }
    },
    round(x, y, z, radius, topRadius, height, sides, color, lid = color) {
      const at = (i: number, r: number, h: number): Point => {
        const angle = (2 * Math.PI * (i + 0.5)) / sides;
        return [x + r * Math.cos(angle), y + h, z - r * Math.sin(angle)];
      };
      const top: Point[] = [];
      for (let i = 0; i < sides; i += 1) {
        tool.face([at(i, radius, 0), at(i + 1, radius, 0), at(i + 1, topRadius, height), at(i, topRadius, height)], color);
        top.push(at(i, topRadius, height));
      }
      if (topRadius > 0) tool.face(top, lid);
    },
    blob(x, y, z, radiusX, radiusY, radiusZ, color, smooth = false) {
      const ball = (smooth ? SMOOTH_BALL : BALL)!;
      const corner = (n: number): Point => [
        x + radiusX * ball.getX(n), y + radiusY * ball.getY(n), z + radiusZ * ball.getZ(n),
      ];
      for (let n = 0; n < ball.count; n += 3) tool.face([corner(n), corner(n + 1), corner(n + 2)], color);
    },
  };

  build(tool);
  const material = new THREE.MeshBasicMaterial();
  const { geometry } = triangles.mesh((color, out) => out.set(color), material).mesh;
  geometry.computeBoundingBox();
  return geometry;
}
