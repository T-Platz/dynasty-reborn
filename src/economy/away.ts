/**
 * What happens to a town while the game is closed. The method, its reasons and its traps: "Time away" in vault/architecture.md.
 * Only `tick` calculates. This file plays single minutes with it and stretches what they changed.
 */
import { GOODS } from "../data/goods";
import { STORE_FULL_FROM } from "../data/rules";
import { newFlows, prepare, tick, type Flows, type Ready } from "./tick";
import type { AwayReport, Forever, Run } from "./types";

const MINUTE = 60;

/**
 * How far off a single jump may be at first, as a share of the limit of a stock or of the gold that comes in.
 * It doubles with every `DOUBLES_AFTER` minutes that had to be played, so a town that never settles gets a rougher result
 * instead of endless work. After about 1,200 played minutes everything counts as standing still, and the next jump is the last one.
 */
const ERROR = 1e-6;
const DOUBLES_AFTER = 40;

/** What changes by less than this part of the error in a minute stands still. Otherwise a yard that fills very slowly would stop a jump. */
const STANDS_STILL = 1e-3;

/**
 * A stock below this share of its limit counts as empty. While goods come in and are used up at once it is never exactly 0:
 * it holds what the storehouses brought in the last second, and that is about a fifth of this share.
 */
export const STORE_EMPTY_BELOW = 0.01;

/** A stock, a yard or a speed-up. */
interface Amount {
  /** A speed-up has none. */
  limit: number;
  get(): number;
  set(value: number): void;
}

/** What happened in one minute. */
interface Change {
  /** In the order of `Away.amounts`. */
  amounts: number[];
  gold: number;
  /** In the order of `GOODS`. */
  made: number[];
}

type Fill = "full" | "empty" | "between";

interface Away {
  run: Run;
  ready: Ready;
  flows: Flows;
  /** The stocks in the order of `GOODS`, the yards in the order of `ready.producers`, then the speed-ups. */
  amounts: Amount[];
  atStart: Fill[];
  report: AwayReport;
}

/**
 * Lets the town run on for `seconds`. Only whole seconds are played. A fraction stays in `run.seconds` and counts as soon as it
 * has grown to a whole second, so many short absences are worth as much as a long one.
 * Anything but a positive, finite number changes nothing.
 */
export function advance(run: Run, forever: Forever, seconds: number): AwayReport {
  const report: AwayReport = { seconds: 0, gold: 0, made: { wheat: 0, flour: 0, bread: 0 }, first: null };
  if (!(seconds > 0 && seconds < Infinity)) return report;
  report.seconds = seconds;

  const end = run.seconds + seconds;
  let left = Math.floor(end) - Math.floor(run.seconds);
  const ready = prepare(run, forever);
  const atStart = GOODS.map(good => fill(run.store[good], ready.limits[good]));
  const away: Away = { run, ready, flows: newFlows(), amounts: watch(run, ready), atStart, report };

  let last: Change | null = null;
  for (let played = 0; left >= MINUTE; played++) {
    const now = play(away, MINUTE);
    left -= MINUTE;
    if (last) {
      const error = ERROR * 2 ** (played / DOUBLES_AFTER);
      const pace = withoutSpecks(away, now, error * STANDS_STILL);
      // Stops a minute early. Exactly at the turning point, rounding could leave a speck below zero, and such a save is refused.
      // No town was seen where this happens, but the division and the multiplication allow it.
      const minutes = Math.floor(Math.min(left / MINUTE, untilTurn(away, pace) - 1, untilOff(away, last, pace, error)));
      if (minutes > 0) {
        jump(away, pace, minutes);
        left -= minutes * MINUTE;
      }
    }
    last = now;
  }
  play(away, left);
  run.seconds = end;
  return report;
}

function watch(run: Run, { limits, producers }: Ready): Amount[] {
  const stocks = GOODS.map(good => ({
    limit: limits[good],
    get: () => run.store[good],
    set: (value: number) => void (run.store[good] = value),
  }));
  const yards = producers.map(({ at, yardLimit }) => ({
    limit: yardLimit,
    get: () => run.buildings[at]!.yard,
    set: (value: number) => void (run.buildings[at]!.yard = value),
  }));
  const boosts = producers.map(({ at }) => ({
    limit: Infinity,
    get: () => run.buildings[at]!.boost,
    set: (value: number) => void (run.buildings[at]!.boost = value),
  }));
  return [...stocks, ...yards, ...boosts];
}

/** Plays second by second. */
function play({ run, ready, flows, amounts, atStart, report }: Away, seconds: number): Change {
  const before = amounts.map(amount => amount.get());
  let gold = 0;
  const made = GOODS.map(() => 0);
  for (let i = 0; i < seconds; i++) {
    tick(run, ready, flows);
    gold += flows.gold;
    GOODS.forEach((good, g) => {
      made[g]! += flows.goods[good].made;
      if (report.first) return;
      const became = fill(run.store[good], ready.limits[good]);
      if (became !== "between" && became !== atStart[g]) report.first = { good, became };
    });
  }
  const change = { amounts: amounts.map((amount, i) => amount.get() - before[i]!), gold, made };
  note(report, change, 1);
  return change;
}

function note(report: AwayReport, { gold, made }: Change, times: number): void {
  report.gold += gold * times;
  GOODS.forEach((good, g) => (report.made[good] += made[g]! * times));
}

/** Lets so many minutes pass, each of which changes the same. */
function jump(away: Away, pace: Change, minutes: number): void {
  const { run, amounts, report } = away;
  report.first ??= firstInJump(away, pace, minutes);
  amounts.forEach((amount, i) => {
    if (pace.amounts[i] !== 0) amount.set(amount.get() + pace.amounts[i]! * minutes);
  });
  run.gold += pace.gold * minutes;
  note(report, pace, minutes);
}

/** What a change is compared with: the limit. For a speed-up, and for a stock without any storehouse, it is 1. */
const scale = ({ limit }: Amount) => (limit < Infinity && limit) || 1;

function withoutSpecks({ amounts }: Away, change: Change, speck: number): Change {
  return { ...change, amounts: change.amounts.map((d, i) => (Math.abs(d) <= speck * scale(amounts[i]!) ? 0 : d)) };
}

/** Minutes until something happens that changes the pace at once. */
function untilTurn({ run, ready, amounts }: Away, pace: Change): number {
  let soonest = Infinity;
  /** Something happens when `distance` has become 0. Below 0, a value is beyond that point and comes back. */
  const turnsAtZero = (distance: number, change: number) => {
    if (change !== 0 && distance * change <= 0) soonest = Math.min(soonest, -distance / change);
  };
  amounts.forEach(({ limit, get }, i) => {
    turnsAtZero(get(), pace.amounts[i]!);
    if (limit < Infinity) turnsAtZero(limit - get(), -pace.amounts[i]!);
  });
  // The room in the store that is left when everything from the yards has been collected.
  GOODS.forEach((good, g) => {
    let room = ready.limits[good] - run.store[good];
    let change = -pace.amounts[g]!;
    ready.producers.forEach((producer, p) => {
      if (producer.good !== good || producer.storehouses.length === 0) return;
      room -= run.buildings[producer.at]!.yard;
      change -= pace.amounts[GOODS.length + p]!;
    });
    turnsAtZero(room, change);
  });
  return soonest;
}

/** Minutes until a jump is off by `error`, if the pace goes on bending as it did from the last minute to this one. */
function untilOff({ amounts }: Away, last: Change, pace: Change, error: number): number {
  let soonest = Infinity;
  amounts.forEach((amount, i) => {
    const change = pace.amounts[i]!;
    const bend = Math.abs(change - last.amounts[i]!);
    if (change === 0 || bend === 0) return;
    // After change / bend minutes, something that slows down has come to rest.
    soonest = Math.min(soonest, Math.abs(change) / bend, Math.sqrt((2 * error * scale(amount)) / bend));
  });
  // Rarely the tightest bound, but without it single, very uneven towns were off by almost 1% in gold after 8 hours.
  const bend = Math.abs(pace.gold - last.gold);
  return bend > 0 ? Math.min(soonest, (2 * error * pace.gold) / bend) : soonest;
}

function fill(stock: number, limit: number): Fill {
  if (stock > limit * STORE_FULL_FROM) return "full";
  return stock <= limit * STORE_EMPTY_BELOW ? "empty" : "between";
}

/** Several goods can run full or empty during one jump. */
function firstInJump({ run, ready, atStart }: Away, pace: Change, minutes: number): AwayReport["first"] {
  let first: AwayReport["first"] = null;
  let soonest = minutes;
  GOODS.forEach((good, g) => {
    const change = pace.amounts[g]!;
    const became = change > 0 ? "full" : "empty";
    const border = ready.limits[good] * (became === "full" ? STORE_FULL_FROM : STORE_EMPTY_BELOW);
    const wait = (border - run.store[good]) / change;
    if (became === atStart[g] || !(wait >= 0 && wait <= soonest)) return;
    soonest = wait;
    first = { good, became };
  });
  return first;
}
