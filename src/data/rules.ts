/** The balance numbers that do not belong to one building. */

/** Gold of a new town. */
export const START_GOLD = 250;

/** How many houses cost nothing. */
export const FREE_HOUSES = 1;

/** Share of the price of a building and of its levels that comes back on removal. */
export const REFUND_SHARE = 0.5;

/** Gold for claimed tiles. `first` buys the first tile beyond the start area, every further one costs `growth` times more. */
export const LAND_PRICE = { first: 40, growth: 1.12 };

/** What every level above the first adds to the effect of a building, as a share of level 1. */
export const LEVEL_GAIN = 0.2;

/** Reaching one of `levels`, and after the last of them every `thenEvery` levels, multiplies the effect by `factor`. */
export const MILESTONES = { levels: [10, 25, 50, 100], thenEvery: 50, factor: 2 };

/** Distances in tiles. Touching tiles are 1 apart. */
export const RANGES = {
  /** A producer fetches from another one. */
  supply: 2,
  /** A storehouse collects from a producer and hands out to it. */
  storehouse: 3,
  /** A marketplace serves a house. */
  marketplace: 3,
};

/** A yard holds what its building makes in this many seconds. */
export const YARD_SECONDS = 60;

/** From this share of its limit on, the store counts as full for a good when the game says why goods stay in a yard. */
export const STORE_FULL_FROM = 0.9;

/** Speeding up a producer by touch. */
export const BOOST = {
  /** How many times faster it works meanwhile. */
  factor: 2,
  /** Seconds of speed-up that one tap adds. */
  secondsPerTap: 2,
  /** No more seconds than this can be saved up. */
  longestSeconds: 30,
  /** Holding the finger down counts as this many taps per second. */
  tapsPerSecondHeld: 5,
};

/** All per resident and minute. */
export const RESIDENTS = {
  /** Gold that everybody pays. */
  baseTax: 1,
  /** Bread eaten by a resident with a marketplace. */
  breadNeed: 0.5,
  /** Gold paid on top when fed in full, less in step with a smaller share. */
  breadTax: 4,
};

/** The numbers per minute on the screen are averaged over about this many seconds, so that they do not flicker. */
export const SMOOTHING_SECONDS = 5;
