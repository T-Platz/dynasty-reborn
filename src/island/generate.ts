// An island from a world and a seed. The world's data draws the pattern, the seed then moves single tiles.
// Only whole numbers, plus, minus, times, divide and square roots decide about a tile, so that every browser
// gets the same island. A change here changes the islands of saved games.
import { RANGES } from "../data/rules";
import { ISLAND, type Patches, type Spot, type World } from "../data/worlds";
import { distance, hexKey, neighbors, tilesWithin, toGround, type Hex } from "../grid/hex";
import { buildable } from "./tile";
import type { Island, Tile } from "./types";

/** A place of the map: a hex, where it lies and which places touch it. */
interface Place {
  hex: Hex;
  x: number;
  y: number;
  around: number[];
}

/** The tile of every place. Undefined is sea. */
type Drawing = (Tile | undefined)[];

export function generateIsland(world: World, seed: number): Island {
  const places = layPlaces(world);
  const { drawing, start } = draw(world, places);
  if (!startFits(world, places, drawing, start) || !sound(places, drawing)) {
    throw new Error(`The data of world "${world.id}" breaks a rule`);
  }
  // The start area and the ring around it are the same for every seed.
  vary(places, drawing, new Set(start.flatMap(i => [i, ...places[i]!.around])), seed);
  const tiles = drawing.filter(tile => tile !== undefined);
  return {
    world: world.id,
    seed,
    tiles: new Map(tiles.map(tile => [hexKey(tile.hex), tile])),
    start: start.map(i => places[i]!.hex),
  };
}

/** All places that could be land, those near the middle first. */
function layPlaces(world: World): Place[] {
  // A hex at some distance from the middle is at most 1.2 times as many steps away. 2 more for the sea around it.
  const reach = Math.max(...world.land.map(({ x, y, r }) => Math.sqrt(x * x + y * y) + r));
  const middle = { q: 0, r: 0 };
  const hexes = tilesWithin(middle, Math.ceil(1.2 * (reach + world.roughness)) + 2);
  hexes.sort((a, b) => distance(a, middle) - distance(b, middle));
  const index = new Map(hexes.map((hex, i) => [hexKey(hex), i]));
  return hexes.map(hex => {
    const { x, z } = toGround(hex, 1 / Math.sqrt(3)); // touching tiles are 1 apart
    const around = neighbors(hex).flatMap(next => index.get(hexKey(next)) ?? []);
    return { hex, x, y: z, around };
  });
}

/** The world's own pattern, the same for every seed. */
function draw(world: World, places: Place[]): { drawing: Drawing; start: number[] } {
  const every = places.map((_, i) => i);
  /** How far the world's unevenness pushes a border at a place, in tiles. Each layer has its own. */
  const push = (layer: number, i: number) => {
    const { x, y } = places[i]!;
    return world.roughness * noise(mix(world.pattern, layer), x / world.grain, y / world.grain);
  };

  // Land grows from the start, always to the place that lies deepest inside the shape.
  const depth = every.map(i => {
    const inside = Math.max(...world.land.map(spot => spot.r - away(places[i]!, spot)));
    const cut = world.bays.reduce((sum, spot) => sum + Math.max(0, spot.r - away(places[i]!, spot)), 0);
    return inside - cut + push(0, i);
  });
  const land = new Set<number>();
  grow(places, world.tiles, closest(places, every, world.start), i => -depth[i]!, i => !!land.add(i));
  tidy(places, land);

  const drawing: Drawing = places.map(({ hex }, i) => (land.has(i) ? { hex, height: 1, cover: "none" } : undefined));
  const ground = [...land].sort((a, b) => a - b);
  const coast = ground.filter(i => places[i]!.around.some(next => !land.has(next)));
  /** No group touches these: the start, once it is known. */
  const kept = new Set<number>();

  /**
   * A group around each spot of the patches, on the tiles of `among`. Together they are the share of `all` tiles.
   * A group starts on the open tile closest to its spot, and `take` may still refuse a tile.
   */
  const spread = (layer: number, patches: Patches, all: number, among: number[], take: (i: number) => boolean) => {
    const taken = new Set<number>();
    const pushed: number[] = [];
    for (const i of among) pushed[i] = push(layer, i);
    let left = Math.round(patches.share * all);
    const group = (spot: Spot, count: number) => {
      const open = new Set(among.filter(i => !taken.has(i) && !kept.has(i) && buildable(drawing[i])));
      if (count === 0 || open.size === 0) return;
      const rank = (i: number) => away(places[i]!, spot) + pushed[i]!;
      const grown = grow(places, count, closest(places, [...open], spot), rank, i => open.has(i) && take(i));
      for (const i of grown) taken.add(i);
      left -= grown.length;
    };
    // A spot with twice the radius gets a group four times as large.
    let weight = patches.spots.reduce((sum, spot) => sum + spot.r * spot.r, 0);
    for (const spot of patches.spots) {
      group(spot, Math.round((left * spot.r * spot.r) / weight));
      weight -= spot.r * spot.r;
    }
    // A group that was hemmed in has stopped short. The others make up for it.
    for (const spot of patches.spots) group(spot, left);
  };

  spread(1, world.hills, ground.length, ground, i => {
    drawing[i] = { ...drawing[i]!, height: 2 };
    return true;
  });

  const toStart = (i: number) => away(places[i]!, world.start);
  const start = grow(places, world.start.tiles, closest(places, ground, world.start), toStart, i => land.has(i));
  for (const i of start) kept.add(i);

  /** Makes a tile unbuildable, unless the buildable land would fall apart. */
  const block = (i: number, change: Partial<Tile>) => {
    const tile = drawing[i]!;
    drawing[i] = { ...tile, ...change };
    if (groups(places, j => buildable(drawing[j])).length === 1) return true;
    drawing[i] = tile;
    return false;
  };

  const low = coast.filter(i => drawing[i]!.height === 1);
  spread(2, world.beach, coast.length, low, i => block(i, { height: 0 }));
  spread(3, world.rock, ground.length, ground, i => block(i, { cover: "rock" }));
  spread(4, world.forest, ground.length, ground, i => block(i, { cover: "forest" }));

  return { drawing, start };
}

/** One way in which a seed changes an island: something leaves one place and appears at another. */
interface Move {
  has(tile: Tile | undefined): boolean;
  /** May it leave this place, which has it? */
  leaves(tile: Tile | undefined): boolean;
  /** May it appear on this place? */
  fits(tile: Tile | undefined, i: number): boolean;
  put(i: number): Tile | undefined;
  take(i: number): Tile | undefined;
}

/**
 * Moves single tiles of coast, hills, beach, rock and forest, never a place that is `done` and never one twice.
 * A move that breaks a rule is dropped and the next one of the seed is tried. Each changes two places, so that
 * any two seeds of a world keep the share of tiles that `ISLAND.sharedBySeeds` asks for.
 */
function vary(places: Place[], drawing: Drawing, done: Set<number>, seed: number): void {
  const touches = (i: number, is: (tile: Tile | undefined) => boolean) => places[i]!.around.some(next => is(drawing[next]));
  const sea = (tile: Tile | undefined) => tile === undefined;
  const plain = (tile: Tile | undefined) => tile?.height === 1 && tile.cover === "none";
  const change = (i: number, part: Partial<Tile>): Tile => ({ ...drawing[i]!, ...part });
  const cover = (kind: "rock" | "forest"): Move => ({
    has: tile => tile?.cover === kind,
    leaves: () => true,
    fits: tile => tile !== undefined && buildable(tile),
    put: i => change(i, { cover: kind }),
    take: i => change(i, { cover: "none" }),
  });
  const moves: Move[] = [
    // The coast: only bare plains go under or come up.
    {
      has: tile => tile !== undefined,
      leaves: plain,
      fits: sea,
      put: i => ({ hex: places[i]!.hex, height: 1, cover: "none" }),
      take: () => undefined,
    },
    {
      has: tile => tile?.height === 2,
      leaves: () => true,
      fits: tile => tile?.height === 1,
      put: i => change(i, { height: 2 }),
      take: i => change(i, { height: 1 }),
    },
    {
      has: tile => tile?.height === 0,
      leaves: () => true,
      fits: (tile, i) => plain(tile) && touches(i, sea),
      put: i => change(i, { height: 0 }),
      take: i => change(i, { height: 1 }),
    },
    cover("rock"),
    cover("forest"),
  ];

  const size = drawing.filter(Boolean).length;
  const differ = 1 - ISLAND.sharedBySeeds;
  // Number of moves. Each changes two places, and two seeds together differ in no more than `differ` of their tiles.
  const wanted = Math.floor((size * differ) / (2 + differ) / 2);
  const key = seedKey(seed);
  let draws = 0;
  const pick = <T>(list: T[]): T | undefined => list[mix(key, draws++) % list.length];

  // The second number only stops the loop if a world has too few places to change.
  for (let moved = 0; moved < wanted && draws < 100 * wanted; ) {
    const move = pick(moves)!;
    const free = places.map((_, i) => i).filter(i => !done.has(i));
    // It leaves the edge of a group and appears next to one.
    const edge = (i: number) => move.has(drawing[i]) && move.leaves(drawing[i]) && touches(i, next => !move.has(next));
    const from = pick(free.filter(edge));
    const to = pick(free.filter(i => i !== from && move.fits(drawing[i], i) && touches(i, move.has)));
    if (from === undefined || to === undefined) continue;
    const before = [drawing[from], drawing[to]];
    drawing[from] = move.take(from);
    drawing[to] = move.put(to);
    if (sound(places, drawing)) {
      done.add(from).add(to);
      moved += 1;
    } else {
      [drawing[from], drawing[to]] = before;
    }
  }
}

/** Takes away land that sticks out by a single tile and fills holes. */
function tidy(places: Place[], land: Set<number>): void {
  let stray: number[];
  do {
    stray = [...land].filter(i => places[i]!.around.filter(next => land.has(next)).length < 2);
    for (const i of stray) land.delete(i);
  } while (stray.length > 0);
  // The largest sea is the one around the island. Every other one is a hole.
  const seas = groups(places, i => !land.has(i)).sort((a, b) => b.length - a.length);
  for (const hole of seas.slice(1)) for (const i of hole) land.add(i);
}

/**
 * Picks up to `count` places: `first`, then always the one with the lowest rank that touches a picked one.
 * `take` may refuse a place. Returns the places in the order in which they were taken.
 */
function grow(
  places: Place[],
  count: number,
  first: number,
  rank: (i: number) => number,
  take: (i: number) => boolean,
): number[] {
  const picked: number[] = [];
  const seen = new Set<number>();
  const edge: number[] = [];
  const pick = (i: number) => {
    if (picked.length >= count || seen.has(i)) return;
    seen.add(i);
    if (!take(i)) return;
    picked.push(i);
    edge.push(...places[i]!.around.filter(next => !seen.has(next)));
  };
  pick(first);
  while (picked.length < count && edge.length > 0) {
    let best = 0;
    for (let k = 1; k < edge.length; k += 1) if (rank(edge[k]!) < rank(edge[best]!)) best = k;
    pick(edge.splice(best, 1)[0]!);
  }
  return picked;
}

/** The connected groups among the places that are members. */
function groups(places: Place[], member: (i: number) => boolean): number[][] {
  const seen = new Uint8Array(places.length);
  const found: number[][] = [];
  for (let first = 0; first < places.length; first += 1) {
    if (seen[first] || !member(first)) continue;
    seen[first] = 1;
    const group = [first];
    for (let n = 0; n < group.length; n += 1) {
      for (const next of places[group[n]!]!.around) {
        if (seen[next] || !member(next)) continue;
        seen[next] = 1;
        group.push(next);
      }
    }
    found.push(group);
  }
  return found;
}

/** The rules of the ground that every island keeps. */
function sound(places: Place[], drawing: Drawing): boolean {
  const land = (i: number) => drawing[i] !== undefined;
  const size = drawing.filter(Boolean).length;
  if (size < ISLAND.leastTiles || size > ISLAND.mostTiles) return false;
  for (let i = 0; i < places.length; i += 1) {
    if (!land(i)) continue;
    const { around } = places[i]!;
    if (around.filter(land).length < 2) return false; // sticks out
    if (drawing[i]!.height === 0 && around.every(land)) return false; // beach away from the sea
  }
  // The island, the sea around it and the land to build on are each in one piece.
  const whole = [land, (i: number) => !land(i), (i: number) => buildable(drawing[i])];
  if (whole.some(member => groups(places, member).length !== 1)) return false;
  const kinds: ((tile: Tile) => boolean)[] = [
    tile => tile.height === 2,
    tile => tile.height === 0,
    tile => tile.cover === "rock",
    tile => tile.cover === "forest",
  ];
  return kinds.every(is =>
    groups(places, i => land(i) && is(drawing[i]!)).every(group => group.length >= ISLAND.smallestGroup),
  );
}

/** Whether the start area has room for a first town. */
function startFits(world: World, places: Place[], drawing: Drawing, start: number[]): boolean {
  const plains = start.filter(i => drawing[i]!.height === 1);
  // A mill on these hills can fetch from a farm on the plain.
  const millHills = start.filter(
    i => drawing[i]!.height === 2 && plains.some(j => distance(places[i]!.hex, places[j]!.hex) <= RANGES.supply),
  );
  return start.length === world.start.tiles && plains.length >= world.start.plains && millHills.length >= world.start.hills;
}

/** From a place to the middle of a spot, in tiles. */
function away(place: Place, spot: Pick<Spot, "x" | "y">): number {
  const x = place.x - spot.x;
  const y = place.y - spot.y;
  return Math.sqrt(x * x + y * y);
}

/** The one of `among` that is closest to the middle of a spot. */
function closest(places: Place[], among: number[], spot: Pick<Spot, "x" | "y">): number {
  return among.reduce((best, i) => (away(places[i]!, spot) < away(places[best]!, spot) ? i : best));
}

/** Stirs a whole number into a hash of 32 bits. */
function mix(hash: number, value: number): number {
  let mixed = Math.imul(hash ^ 0x5bd1e995, 0x9e3779b1) ^ value;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

/** A hash of any whole number, however large. */
function seedKey(seed: number): number {
  let key = seed < 0 ? 1 : 0;
  for (let rest = Math.abs(seed); rest > 0; rest = Math.floor(rest / 4294967296)) key = mix(key, rest % 4294967296);
  return key;
}

/** Smooth chance from -0.5 to 0.5 that changes over a distance of about 1. */
function noise(key: number, x: number, y: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const between = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number) => mix(mix(key, left + dx), top + dy) / 4294967296;
  const row = (dy: number) => between(corner(0, dy), corner(1, dy), ease(x - left));
  return between(row(0), row(1), ease(y - top)) - 0.5;
}
