/** Numbers and times as short texts, in English style. */

const UNITS = ["", "K", "M", "B", "T"];
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** After T come aa, ab, … az, ba, …: enough for every number there is. */
function unitName(step: number): string {
  if (step < UNITS.length) return UNITS[step]!;
  const pair = step - UNITS.length;
  return LETTERS[Math.floor(pair / 26)]! + LETTERS[pair % 26]!;
}

function short(value: number, round: (x: number) => number): string {
  if (value < 0) return `-${short(-value, round)}`;
  if (value === Infinity) return "∞";
  let scaled = value;
  let step = 0;
  for (; scaled >= 1000 * (1 - 1e-12); step++) scaled /= 1000;
  // What only the computer's rounding adds or takes away must not count.
  scaled *= round === Math.ceil ? 1 - 1e-12 : 1 + 1e-12;
  const factor = step > 0 && scaled < 100 ? 10 : 1;
  let shown = round(scaled * factor) / factor;
  // Rounding up can reach the next unit: 999.5 is 1.0K.
  if (shown >= 1000) {
    shown /= 1000;
    step++;
  }
  return shown.toFixed(step > 0 && shown < 100 ? 1 : 0) + unitName(step);
}

/** What somebody has: 999, 1.0K, 12.3K, 123K, 3.4M. Rounded down, so it never promises more than there is. */
export const formatNumber = (value: number): string => short(value, Math.floor);

/** What something costs. Rounded up: if the gold shown reaches the price shown, it is enough. */
export const formatPrice = (price: number): string => short(price, Math.ceil);

/** Per minute. Below 10 with one decimal, so that small gains show. */
export function formatRate(perMinute: number): string {
  const size = Math.abs(perMinute);
  if (size === 0 || size >= 10) return formatNumber(perMinute);
  const sign = perMinute < 0 ? "-" : "";
  if (size < 0.1) return `${sign}<0.1`;
  return sign + (Math.floor(size * 10 * (1 + 1e-12)) / 10).toFixed(1);
}

/** A share from 0 to 1. Only a full one is 100%. */
export const formatPercent = (share: number): string => `${Math.floor(share * 100 * (1 + 1e-12))}%`;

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
