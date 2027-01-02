/**
 * How far the view may go, as pure math on the ground. An island has bays, so there are two limits:
 *
 * - The **outline**, as if a rubber band were put around the land. It has no dents, so its nearest point never jumps
 *   while a finger drags along or across a bay.
 * - The **rest**: where the view may stay when nobody touches it. There, land is always near the middle, also in a bay.
 */
export interface Place {
  x: number;
  z: number;
}

const between = (from: Place, to: Place, share: number): Place =>
  ({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share });

/** Above 0 if `c` lies on the left of the way from `a` to `b`. */
const side = (a: Place, b: Place, c: Place) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);

/** The corners of the outline, once around. */
function outlineOf(land: Place[]): Place[] {
  const sorted = [...land].sort((a, b) => a.x - b.x || a.z - b.z);
  const half = (places: Place[]) => {
    const line: Place[] = [];
    for (const place of places) {
      while (line.length > 1 && side(line.at(-2)!, line.at(-1)!, place) <= 0) line.pop();
      line.push(place);
    }
    return line;
  };
  const corners = [...half(sorted).slice(0, -1), ...half(sorted.reverse()).slice(0, -1)];
  return corners.length ? corners : land; // a single tile
}

function nearestInside(corners: Place[], place: Place): Place {
  let best = corners[0]!;
  let least = Infinity;
  let inside = true;
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length]!;
    if (side(from, to, place) <= 0) inside = false;
    const long = (to.x - from.x) ** 2 + (to.z - from.z) ** 2;
    const along = long ? ((place.x - from.x) * (to.x - from.x) + (place.z - from.z) * (to.z - from.z)) / long : 0;
    const there = between(from, to, Math.min(1, Math.max(0, along)));
    const way = Math.hypot(there.x - place.x, there.z - place.z);
    if (way < least) [best, least] = [there, way];
  });
  return inside ? { x: place.x, z: place.z } : best;
}

/** `land` holds the middle of every tile, in ground units. */
export function createLimits(land: Place[]) {
  const xs = land.map(({ x }) => x);
  const zs = land.map(({ z }) => z);
  const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  const half = { x: Math.max(...xs) - middle.x, z: Math.max(...zs) - middle.z };
  const outline = outlineOf(land);

  /** Pulls the land together around its middle, so that its farthest tiles move in by `inset`. */
  function shrinkBy(inset: Place): (place: Place) => Place {
    const x = half.x ? Math.max(0, 1 - inset.x / half.x) : 0;
    const z = half.z ? Math.max(0, 1 - inset.z / half.z) : 0;
    return place => ({ x: middle.x + (place.x - middle.x) * x, z: middle.z + (place.z - middle.z) * z });
  }

  return {
    middle,
    /** The nearest place within the outline, which is `inset` smaller than the land. */
    within: (place: Place, inset: Place) => nearestInside(outline.map(shrinkBy(inset)), place),
    /** The same, but also so close to a tile that it is at most `reach` away, measured separately along x and z. */
    rest(place: Place, inset: Place, reach: Place): Place {
      const shrink = shrinkBy(inset);
      const edge = nearestInside(outline.map(shrink), place);
      let best = edge;
      let least = Infinity;
      for (const real of land) {
        const tile = shrink(real);
        const way = Math.hypot((tile.x - edge.x) / reach.x, (tile.z - edge.z) / reach.z);
        if (way < least) [best, least] = [tile, way];
      }
      return least > 1 ? between(best, edge, 1 / least) : edge;
    },
  };
}
