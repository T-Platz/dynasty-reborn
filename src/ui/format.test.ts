import { describe, expect, it } from "vitest";
import { formatNumber, formatPercent, formatPrice, formatRate, formatTime } from "./format";

/** What a short number means. */
const size = (text: string): number => {
  const [, digits, unit] = /^([\d.]+)(.*)$/.exec(text)!;
  const step = ["", "K", "M", "B", "T", "aa"].indexOf(unit!);
  return Number(`${digits}e${3 * step}`);
};

describe("numbers", () => {
  it("are whole below 1000 and short from there", () => {
    const cases: [number, string][] = [
      [0, "0"], [0.9, "0"], [1, "1"], [999, "999"], [999.9, "999"],
      [1000, "1.0K"], [1049, "1.0K"], [1100, "1.1K"], [1200, "1.2K"], [4100, "4.1K"], [99_999, "99.9K"],
      [100_000, "100K"], [999_950, "999K"], [999_999, "999K"], [1_000_000, "1.0M"], [3_400_000, "3.4M"],
      [999_999_999, "999M"], [2.5e9, "2.5B"], [7e12, "7.0T"], [1e15, "1.0aa"], [1e18, "1.0ab"], [1e93, "1.0ba"],
      [1e300, "1.0dr"], [-1500, "-1.5K"],
    ];
    for (const [value, text] of cases) expect(formatNumber(value), String(value)).toBe(text);
  });

  it("have an ending of one or two letters up to the largest number", () => {
    expect(formatNumber(Infinity)).toBe("∞");
    expect(formatNumber(Number.MAX_VALUE)).toMatch(/^\d{1,3}(\.\d)?[a-z]{2}$/);
    for (let exponent = 3; exponent <= 300; exponent++) {
      expect(formatNumber(Number(`1e${exponent}`)), `1e${exponent}`).toMatch(/^(1\.0|10\.0|100)([KMBT]|[a-z]{2})$/);
    }
  });

  it("round a price up, so that it never looks cheaper than it is", () => {
    const cases: [number, string][] = [
      [0, "0"], [20, "20"], [22.5, "23"], [999.5, "1.0K"], [1000, "1.0K"], [1001, "1.1K"], [4100, "4.1K"],
      [99_950, "100K"], [999_950, "1.0M"], [999_999_999, "1.0B"], [1e300, "1.0dr"],
    ];
    for (const [price, text] of cases) expect(formatPrice(price), String(price)).toBe(text);
  });

  it("never show enough gold for a price that is not reached", () => {
    // The closest number below a price, and prices that a computer gets to by multiplying.
    const below = (x: number) => x - x * Number.EPSILON;
    const prices = [1, 20, 900, 1000, 1100, 8200, 99_900, 1e6, 3.4e9, 1e15, 20 * 1.5 ** 13, 40 * 1.12 ** 60];
    for (let price = 7; price < 1e14; price *= 1.0917) prices.push(price, Math.round(price));
    for (const price of prices) {
      const gold = below(price);
      expect(gold).toBeLessThan(price);
      expect(size(formatNumber(gold)), `${gold} of ${price}`).toBeLessThan(size(formatPrice(price)));
      expect(size(formatNumber(price)), String(price)).toBeLessThanOrEqual(price);
      expect(size(formatPrice(gold)), String(gold)).toBeGreaterThanOrEqual(gold);
    }
    expect(formatNumber(899.9999999999999)).toBe("899");
    expect(formatPrice(900)).toBe("900");
  });

  it("show no minus before nothing", () => {
    expect([formatNumber(-0.4), formatNumber(-0), formatRate(-0.04), formatRate(-1)]).toEqual(["0", "0", "0", "-1.0"]);
  });

  it("never reach 1000 of a unit, and grow with the value", () => {
    for (const format of [formatNumber, formatPrice]) {
      let last = 0;
      for (let value = 1; value < 5e14; value *= 1.0137) {
        const text = format(value);
        expect(Number.parseFloat(text), text).toBeLessThan(1000);
        expect(size(text), text).toBeGreaterThanOrEqual(last);
        last = size(text);
      }
    }
  });
});

describe("rates and shares", () => {
  it("show small gains", () => {
    const cases: [number, string][] = [
      [0, "0"], [0.01, "<0.1"], [0.4, "0.4"], [0.7, "0.7"], [8, "8.0"], [9.96, "9.9"], [10, "10"],
      [320.8, "320"], [1500, "1.5K"], [-0.4, "-0.4"], [-58, "-58"],
    ];
    for (const [rate, text] of cases) expect(formatRate(rate), String(rate)).toBe(text);
  });

  it("call only a full share 100%", () => {
    expect([0, 0.29, 0.8, 0.999, 1].map(formatPercent)).toEqual(["0%", "29%", "80%", "99%", "100%"]);
  });
});

describe("times", () => {
  it("name the two largest units", () => {
    const cases: [number, string][] = [
      [0, "0 s"], [0.9, "0 s"], [45, "45 s"], [60, "1 min"], [90, "1 min 30 s"], [3599, "59 min 59 s"],
      [3600, "1 h"], [3659, "1 h"], [12_000, "3 h 20 min"], [86_399, "23 h 59 min"], [86_400, "1 d"],
      [90_000, "1 d 1 h"], [21 * 86_400, "21 d"], [5000 * 86_400, "5.0K d"],
    ];
    for (const [seconds, text] of cases) expect(formatTime(seconds), String(seconds)).toBe(text);
  });
});
