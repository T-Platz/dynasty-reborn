/** Fair sharing, wherever several give to several: fetching from farms, collecting from yards. */

/** Less than this is left over from rounding and is not worth another round. */
const TINY = 1e-9;

// Scratch space, kept between calls because this runs every second.
/** Per giver: which part of each taker's wish it offers in this round. */
const rates: number[] = [];
/** Per taker: first the sum of the rates offered to it, then what a rate of 1 brings. */
const parts: number[] = [];

/**
 * Moves goods from givers to takers until no giver with something left is linked to a taker that still wants some.
 * `links[i]` lists the takers that giver `i` reaches, each one once. `offers` and `wants` are changed in place: afterwards they hold
 * what is left. Neither falls below zero, and a caller that subtracts every `amount` from its own copy of them gets
 * exactly the same numbers. `move` must not call `share`.
 */
export function share(
  offers: number[] | Float64Array,
  wants: number[] | Float64Array,
  links: readonly (readonly number[])[],
  move: (giver: number, taker: number, amount: number) => void,
): void {
  // Every round fills at least one taker or uses up all givers, so it comes to an end.
  let open = true;
  while (open) {
    open = false;
    for (let j = 0; j < wants.length; j++) parts[j] = 0;
    // Each giver offers what it has or what its takers still want, whichever is less, in proportion to their wishes.
    for (let i = 0; i < offers.length; i++) {
      rates[i] = 0;
      if (offers[i]! <= TINY) continue;
      let wanted = 0;
      for (const j of links[i]!) if (wants[j]! > TINY) wanted += wants[j]!;
      if (wanted === 0) continue;
      rates[i] = Math.min(1, offers[i]! / wanted);
      if (rates[i] === 0) continue; // an endless wish would keep the rounds going forever
      for (const j of links[i]!) parts[j]! += rates[i]!;
      open = true;
    }
    // A taker that is offered more than it wants cuts all offers by the same factor.
    for (let j = 0; j < wants.length; j++) {
      parts[j] = wants[j]! > TINY ? wants[j]! / Math.max(1, parts[j]!) : 0;
    }
    for (let i = 0; i < offers.length; i++) {
      if (rates[i] === 0) continue;
      for (const j of links[i]!) {
        // The limits only catch rounding.
        const amount = Math.min(rates[i]! * parts[j]!, offers[i]!, wants[j]!);
        if (amount <= 0) continue;
        offers[i]! -= amount;
        wants[j]! -= amount;
        move(i, j, amount);
      }
    }
  }
}
