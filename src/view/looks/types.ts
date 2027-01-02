import type { BufferGeometry } from "three";
import type { Building } from "../../economy/types";

/**
 * What stands on a tile. A shape has its colors in the corners. Its origin is the middle of the tile on the ground,
 * and its front looks toward +z, where the player is.
 */
export interface Look {
  /** Each one is one draw call. */
  shapes: Record<string, BufferGeometry>;
  /** `touching`: the buildings on the neighboring tiles that lie at the same height. */
  parts(building: Building, touching: Building[]): Part[];
}

export interface Part {
  shape: string;
  x?: number;
  z?: number;
  /** In radians around the vertical, as `rotation.y`. */
  turn?: number;
  /** Turns around the line from back to front through the middle of the shape, as fast as the building is busy. */
  spins?: boolean;
}
