import type { BufferGeometry } from "three";
import type { Building } from "../../economy/types";

/**
 * What stands on a tile. A shape has its colors in the corners. Its origin is the middle of the tile on the ground,
 * and its front looks toward +z, where the player is.
 */
export interface Look {
  /** Each one is one draw call. */
  shapes: Record<string, BufferGeometry>;
  /**
   * `touching`: the buildings on the neighboring tiles, at whatever height. `flat`: for each side of the tile, in the
   * order of `DIRECTIONS`, whether the ground stays level across it, so that something can grow over that edge.
   */
  parts(building: Building, touching: Building[], flat: readonly boolean[]): Part[];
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
