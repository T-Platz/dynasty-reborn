/** Numbers and times as short texts, in English style. */

const UNITS = ["", "K", "M", "B", "T"];
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** After T come aa, ab, … az, ba, …: enough for every number there is. */
function unitName(step: number): string {
  if (step < UNITS.length) return UNITS[step]!;
  const pair = step - UNITS.length;
  return LETTERS[Math.floor(pair / 26)]! + LETTERS[pair % 26]!;
}

/** What the digits with that many zeros are worth. Exact, unlike a product of floating numbers. */
const worth = (digits: number, zeros: number): number => Number(`${digits}e${zeros}`);

/**
 * Three steps of a thousand to a unit. There is no tolerance: what is shown is never above the value when rounding
 * down, and never below it when rounding up. So if the gold shown reaches the price shown, it is enough.
 */
function short(value: number, up: boolean): string {
  if (value === Infinity) return "∞";
  let step = 0;
  while (value >= worth(1000, 3 * step)) step++;
  const decimals = step > 0 && value < worth(100, 3 * step) ? 1 : 0;
  const zeros = 3 * step - decimals;
  let digits = Math.floor(value / worth(1, zeros));
  // The division may be off by one in the last place.
  if (worth(digits, zeros) > value) digits--;
  else if (worth(digits + 1, zeros) <= value) digits++;
  if (up && worth(digits, zeros) < value) digits++;
  let shown = digits / 10 ** decimals;
  // Rounding up can reach the next unit: 999.5 is 1.0K.
  if (shown >= 1000) {
    shown /= 1000;
    step++;
  }
  return shown.toFixed(step > 0 && shown < 100 ? 1 : 0) + unitName(step);
}

/** What somebody has: 999, 1.0K, 12.3K, 123K, 3.4M. Rounded down, so it never promises more than there is. */
export function formatNumber(value: number): string {
  const text = short(Math.abs(value), false);
  // A tiny loss reads "0", without a minus.
  return value < 0 && text !== "0" ? `-${text}` : text;
}

/** What something costs. Rounded up. */
export const formatPrice = (price: number): string => short(price, true);

/** Per minute. Below 10 with one decimal, so that small gains show. */
export function formatRate(perMinute: number): string {
  const size = Math.abs(perMinute);
  if (size >= 10) return formatNumber(perMinute);
  if (size === 0) return "0";
  if (size < 0.1) return perMinute < 0 ? "0" : "<0.1";
  return `${perMinute < 0 ? "-" : ""}${(Math.floor(size * 10) / 10).toFixed(1)}`;
}

/** A share from 0 to 1. Only a full one is 100%. */
export const formatPercent = (share: number): string =>
  `${share < 1 ? Math.min(99, Math.floor(share * 100 + 1e-9)) : Math.floor(share * 100)}%`;

const TIMES = [["d", 86400], ["h", 3600], ["min", 60], ["s", 1]] as const;

/** The two largest units: "45 s", "3 h 20 min", "21 d". */
export function formatTime(seconds: number): string {
  const first = TIMES.findIndex(([, size]) => seconds >= size);
  if (first < 0) return "0 s";
  const [name, size] = TIMES[first]!;
  const text = `${formatNumber(seconds / size)} ${name}`;
  const next = TIMES[first + 1];
  const rest = next ? Math.floor((seconds % size) / next[1]) : 0;
  return rest > 0 ? `${text} ${rest} ${next![0]}` : text;
}
