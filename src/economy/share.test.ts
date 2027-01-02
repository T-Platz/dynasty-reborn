import { describe, expect, it } from "vitest";
import { share } from "./share";

const NOTHING = 1e-9; // less than this is rounding

/** Runs `share` on copies and keeps books on every transfer, as a caller would. */
function run(offers: number[], wants: number[], links: number[][]) {
  const left = { offers: [...offers], wants: [...wants] };
  const yard = [...offers];
  const room = [...wants];
  const got = wants.map(() => 0);
  const wrong: string[] = [];
  share(left.offers, left.wants, links, (i, j, amount) => {
    if (!links[i]!.includes(j)) wrong.push(`moved from ${i} to ${j} without a link`);
    if (!(amount > 0)) wrong.push(`moved ${amount}`);
    yard[i]! -= amount;
    room[j]! -= amount;
    got[j]! += amount;
    if (yard[i]! < 0 || room[j]! < 0) wrong.push(`below zero after moving from ${i} to ${j}`);
  });
  return { ...left, yard, room, got, wrong };
}

/** The same numbers in every test run. */
function dice(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const below = (n: number) => Math.floor(next() * n);
  const shuffled = (n: number) => {
    const list = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const other = below(i + 1);
      [list[i], list[other]] = [list[other]!, list[i]!];
    }
    return list;
  };
  /** Nothing, whole numbers for exact ties, fractions, tiny and huge amounts. */
  const amount = () => [0, 1 + below(5), next() * 10, next() * 1e-3, next() * 1e6][below(5)]!;
  return { next, below, shuffled, amount };
}

function town({ next, below, shuffled, amount }: ReturnType<typeof dice>) {
  const offers = Array.from({ length: 1 + below(7) }, amount);
  const wants = Array.from({ length: 1 + below(7) }, amount);
  const density = next();
  const links = offers.map(() => shuffled(wants.length).filter(() => next() < density));
  return { offers, wants, links };
}

const differ = (a: number, b: number) => Math.abs(a - b) > NOTHING * Math.max(1, Math.abs(a));

describe("share", () => {
  it("splits what a giver has in proportion to what its takers want", () => {
    const { offers, wants, got } = run([6], [4, 8], [[0, 1]]);
    expect(got).toEqual([2, 4]);
    expect(offers).toEqual([0]);
    expect(wants).toEqual([2, 4]);
  });

  it("takes from several givers in proportion to what they offer", () => {
    // The first offers all of its 2, the second no more than the 4 that are wanted.
    const { offers, got } = run([2, 6], [4], [[0], [0]]);
    expect(got).toEqual([4]);
    expect(offers[0]).toBeCloseTo(2 - 4 / 3, 9);
    expect(offers[1]).toBeCloseTo(6 - 8 / 3, 9);
  });

  it("gives what was turned down to another taker", () => {
    // The second giver reaches only the first taker, so the first giver ends up serving the second.
    const { offers, wants, got } = run([4, 4], [4, 4], [[0, 1], [0]]);
    expect(got[0]).toBeCloseTo(4, 9);
    expect(got[1]).toBeCloseTo(8 / 3, 9);
    expect(offers[0]).toBeCloseTo(0, 9);
    expect(offers[1]).toBeCloseTo(4 / 3, 9);
    expect(wants[1]).toBeCloseTo(4 / 3, 9);
  });

  it("moves nothing without goods, wishes or links, and takes room below zero as none", () => {
    for (const [offers, wants, links] of [
      [[], [], []],
      [[5], [], [[]]],
      [[0, -1], [3], [[0], [0]]],
      [[5], [0, -2], [[0, 1]]],
      [[5], [3], [[]]],
    ] as [number[], number[], number[][]][]) {
      const result = run(offers, wants, links);
      expect(result.offers).toEqual(offers);
      expect(result.wants).toEqual(wants);
      expect(result.wrong).toEqual([]);
    }
  });

  it("works on typed arrays too", () => {
    const offers = new Float64Array([6]);
    const wants = new Float64Array([4, 8]);
    share(offers, wants, [[0, 1]], () => {});
    expect([...offers, ...wants]).toEqual([0, 2, 4]);
  });

  it("keeps every limit and leaves no linked pair unserved, in 10,000 random cases", () => {
    const random = dice(1);
    const wrong: string[] = [];
    for (let n = 0; n < 10_000 && wrong.length === 0; n++) {
      const { offers, wants, links } = town(random);
      const result = run(offers, wants, links);
      wrong.push(...result.wrong);
      // What the caller subtracts itself matches what is left, to the last bit.
      if (result.offers.some((left, i) => left !== result.yard[i] || left < 0)) wrong.push("offers are off");
      if (result.wants.some((left, j) => left !== result.room[j] || left < 0)) wrong.push("wants are off");
      links.forEach((takers, i) => {
        for (const j of takers) {
          if (result.offers[i]! > NOTHING && result.wants[j]! > NOTHING) wrong.push(`${i} could still give to ${j}`);
        }
      });
      if (wrong.length > 0) wrong.push(JSON.stringify({ n, offers, wants, links }));
    }
    expect(wrong).toEqual([]);
  });

  it("treats equal takers alike, whatever the order of the lists, in 10,000 random cases", () => {
    const random = dice(2);
    const wrong: string[] = [];
    for (let n = 0; n < 10_000 && wrong.length === 0; n++) {
      const { offers, wants, links } = town(random);
      // A twin of one taker: same wish, same givers.
      const one = random.below(wants.length);
      const twin = wants.push(wants[one]!) - 1;
      for (const takers of links) if (takers.includes(one)) takers.splice(random.below(takers.length + 1), 0, twin);
      const { got } = run(offers, wants, links);
      if (differ(got[one]!, got[twin]!)) wrong.push("twins differ");

      const givers = random.shuffled(offers.length);
      const takers = random.shuffled(wants.length); // new place -> old place
      const moved = run(
        givers.map(i => offers[i]!),
        takers.map(j => wants[j]!),
        givers.map(i => random.shuffled(links[i]!.length).map(k => takers.indexOf(links[i]![k]!))),
      );
      if (takers.some((j, place) => differ(got[j]!, moved.got[place]!))) wrong.push("order matters");
      if (wrong.length > 0) wrong.push(JSON.stringify({ n, offers, wants, links }));
    }
    expect(wrong).toEqual([]);
  });

  it("comes to an end even with an endless wish", () => {
    share([5], [Infinity], [[0]], () => {});
  });
});
