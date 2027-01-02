import { describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { tilesWithin } from "../grid/hex";
import { fromText, LIFTS, seal, toText, VERSION } from "./save";
import type { Building, Save } from "./types";

const TYPES = Object.keys(BUILDINGS) as BuildingType[];

/** The same numbers in every run of the tests. */
function chance(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomSave(random: () => number): Save {
  const below = (end: number) => Math.floor(random() * end);
  /** Zero, whole numbers, fractions, very small and very large ones. */
  const amount = () => [0, below(1000), random() * 100, random() * 1e-9, random() * 1e25][below(5)]!;
  const land = tilesWithin({ q: below(21) - 10, r: below(21) - 10 }, 1 + below(5)).filter(() => random() < 0.8);
  let nextId = below(3);
  const buildings: Building[] = land
    .filter(() => random() < 0.5)
    .map(hex => {
      const type = TYPES[below(TYPES.length)]!;
      const level = BUILDINGS[type].levels ? 1 + below(300) : 1;
      nextId += 1 + below(3);
      return { id: nextId - 1, type, hex, level, yard: amount(), boost: amount() };
    });
  return {
    version: VERSION,
    savedAt: 1.8e12 + below(1e9),
    run: {
      world: "green",
      seed: below(1e9),
      seconds: amount(),
      gold: amount(),
      store: { wheat: amount(), flour: amount(), bread: amount() },
      land,
      buildings,
      nextId,
    },
    forever: {},
    settings: { sound: random() < 0.5, lessMotion: random() < 0.5 },
  };
}

/** A small town with one of everything that the tests below spoil. */
function town(): Save {
  return {
    version: VERSION,
    savedAt: 1.8e12,
    run: {
      world: "green",
      seed: 7,
      seconds: 90,
      gold: 12.5,
      store: { wheat: 1, flour: 0.25, bread: 0 },
      land: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: -1, r: 1 }],
      buildings: [
        { id: 1, type: "farm", hex: { q: 0, r: 0 }, level: 3, yard: 2.5, boost: 0 },
        { id: 2, type: "field", hex: { q: 1, r: 0 }, level: 1, yard: 0, boost: 0 },
      ],
      nextId: 3,
    },
    forever: {},
    settings: { sound: true, lessMotion: false },
  };
}

const read = (save: unknown) => fromText(toText(save as Save));

/** Like `toText`, but keeps fields that do not belong into a save and leaves out missing ones. */
function forge(save: any): string {
  const { land, buildings } = save.run;
  return seal({
    ...save,
    run: {
      ...save.run,
      land: land.flatMap(({ q, r }: any) => [q, r]),
      buildings: buildings.map((b: any) => [b.id, b.type, b.hex.q, b.hex.r, b.level, b.yard, b.boost]),
    },
  });
}

/** The town after a change that TypeScript would not allow. */
function spoiled(change: (save: any) => void) {
  const save = town();
  change(save);
  return fromText(forge(save));
}

/**
 * A save of version 1 as a player may have kept it. It is never written anew: when the format changes,
 * add a lift, keep this text, and add a second one in the new format.
 */
const KEPT_VERSION_1 =
  "DRa7RfTmXwBKRWH6fEDTSh17ztY4DDj6EArQu0EArQu0EAHJBdWJDIEkZ7hdrwA5vuBWTpHQqaAE64tIA5x7I1ESRdXZTGMo43A5" +
  "xOJ2EArIXkACPAxwA5wuKxFMEbhfGVbvoiWmmU5Ca7Rjq1SgettcEAZySiACGAibXTsZH2ABhNh3TNXyWxF35CcWAD6DBcA5znHY" +
  "EAIIlsD0Ke1JD0BqSHCzln2OCzln2PD0BqaSEkcgY9CyGP7JVsIcn1Xm2uoFESRd6fXeUrzcD0BqaYD0cNwKGDkGkPD6IdHuU80N" +
  "YCA3xiE4D0Ke7QEHF9iGCyH9bQVirdSGDIUyXkEAa2exF3n1SVF3n1SVF3n1E3EHF9iHCyGOS3Tr8a4qEAI1t6Em2btOESSdADRL" +
  "pwlAAE77A2TphwaRTfhL3BD0BqgeEAIG8iQn9dsmWnDsfqCzln2PD0uBYeD0FDHXGnmFw9XeHuqWVrroCgD0BqaSESSYpkRSjsRK" +
  "Trz3TAA5wuI1CyGfy6TrgRkoHHFxa6XvcTiDWT4KDKa7RT1hWSYN5aSfc62uAD6UPDMoi0f1WJDI1aGiXmv2rEta9";

const KEPT_TOWN: Save = {
  version: VERSION,
  savedAt: 1_800_000_000_000,
  run: {
    world: "green",
    seed: 4711,
    seconds: 86_400.5,
    gold: 12_345.678,
    store: { wheat: 40.25, flour: 7, bread: 133.5 },
    land: [
      { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
      { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }, { q: 2, r: -1 },
    ],
    buildings: [
      { id: 1, type: "farm", hex: { q: 0, r: 0 }, level: 12, yard: 3.5, boost: 7.25 },
      { id: 2, type: "field", hex: { q: 1, r: 0 }, level: 1, yard: 0, boost: 0 },
      { id: 4, type: "mill", hex: { q: 1, r: -1 }, level: 3, yard: 1 / 3, boost: 30 },
      { id: 5, type: "bakery", hex: { q: 0, r: -1 }, level: 26, yard: 0.1, boost: 1.5 },
      { id: 7, type: "storehouse", hex: { q: -1, r: 0 }, level: 4, yard: 0, boost: 0 },
      { id: 8, type: "house", hex: { q: -1, r: 1 }, level: 51, yard: 0, boost: 0 },
      { id: 9, type: "marketplace", hex: { q: 0, r: 1 }, level: 1, yard: 0, boost: 0 },
    ],
    nextId: 10,
  },
  forever: {},
  settings: { sound: false, lessMotion: true },
};

describe("save", () => {
  it("brings 200 random runs back exactly as they were", () => {
    const random = chance(1);
    for (let i = 0; i < 200; i += 1) {
      const save = randomSave(random);
      expect(read(save)).toEqual({ save });
    }
  });

  it("is one line of letters and digits", () => {
    expect(toText(town())).toMatch(/^DR[0-9A-Za-z]+$/);
  });

  it("still reads a save that was written long ago", () => {
    expect(fromText(KEPT_VERSION_1)).toEqual({ save: KEPT_TOWN });
  });

  it("keeps text beyond ASCII", () => {
    const save = town();
    save.run.world = "caf\u00e9 gr\u00fcn \u5cf6 \u{1f3dd} \u007f \ud800";
    expect(toText(save)).toMatch(/^DR[0-9A-Za-z]+$/);
    expect(read(save)).toEqual({ save });
  });

  it("writes nothing that does not belong into a save", () => {
    const save: any = town();
    for (const part of [save, save.run, save.run.store, save.settings, save.forever, save.run.land[0], save.run.buildings[0]]) {
      part.extra = 1;
    }
    expect(read(save)).toEqual({ save: town() });
  });

  it("survives spaces and line breaks that an app adds", () => {
    const save = town();
    const text = toText(save);
    const wrapped = `  \n${text.replace(/.{10}/g, "$&\r\n")}\u00a0\u200b \n`;
    expect(fromText(wrapped)).toEqual({ save });
    expect(fromText(text.split("").join(" "))).toEqual({ save });
  });

  it.each<[string, (text: string) => string]>([
    ["quotes", t => `"${t}"`],
    ["curly quotes", t => `\u201c${t}\u201d`],
    ["code marks", t => "`" + t + "`"],
    ["words before it", t => `My save: ${t}`],
    ["the name of the game before it", t => `My DR save: ${t}`],
    ["a dot and words after it", t => `${t}. Have fun!`],
    ["marks of a quoted mail", t => t.replace(/.{20}/g, "> $&\n")],
    ["invisible characters", t => t.replace(/.{3}/g, "$&\u200c\u200d\u200e\u200f\u2060\u2068\u2069\u00ad\ufeff")],
  ])("reads a save that was pasted with %s", (_, paste) => {
    expect(fromText(paste(toText(town())))).toEqual({ save: town() });
  });

  it("does not take other text for a save", () => {
    for (const text of ["", "   ", "hello", '{"version":1}', "D", "D.R", toText(town()).toLowerCase()]) {
      expect(fromText(text), text).toEqual({ why: "notASave" });
    }
  });

  it("notices a copy that was cut off at any place", () => {
    const text = toText(town());
    for (let length = 0; length < text.length; length += 1) {
      expect(fromText(text.slice(0, length))).toEqual({ why: length < 2 ? "notASave" : "damaged" });
    }
    for (let start = 1; start < text.length; start += 1) expect(fromText(text.slice(start))).toHaveProperty("why");
  });

  it("never takes 1,000 damaged texts for something else and never throws", () => {
    const random = chance(2);
    const below = (end: number) => Math.floor(random() * end);
    const signs = "0123456789ABCXYZabcxyz-_.,:\"'{}[]ü€";
    const sign = () => signs[below(signs.length)]!;
    let tried = 0;
    while (tried < 1000) {
      const save = randomSave(random);
      const text = toText(save);
      const at = below(text.length);
      const other = below(text.length);
      const damaged = [
        () => text.slice(0, at) + sign() + text.slice(at + 1), // changed
        () => text.slice(0, at) + sign() + text.slice(at), // added
        () => text.slice(0, at) + text.slice(at + 1 + below(20)), // lost
        () => text.slice(0, at) + text.slice(at, at + 1 + below(20)) + text.slice(at), // doubled
        () => [...text].map((c, i) => (i === at ? text[other]! : i === other ? text[at]! : c)).join(""), // swapped
        () => "DR" + Array.from({ length: below(40) }, sign).join(""), // made up
      ][tried % 6]!();
      if (damaged === text) continue;
      tried += 1;
      // A mark added at an end, for example, leaves the save itself whole. Then it must come back unchanged.
      const result = fromText(damaged);
      if ("save" in result) expect(result, damaged).toEqual({ save });
      else expect(result, damaged).toHaveProperty("why");
    }
  });

  it("needs less than 15 kilobytes for a town with 150 buildings", () => {
    const land = tilesWithin({ q: -20, r: -20 }, 9).slice(0, 250);
    const save = town();
    save.run.land = land;
    // About the longest that a building is written: a producer with fractions everywhere.
    save.run.buildings = land.slice(0, 150).map((hex, i) => ({
      id: 1000 + i, type: "bakery", hex, level: 250, yard: 100 + 1 / 3, boost: 10 + 1 / 7,
    }));
    save.run.nextId = 2000;
    expect(read(save)).toEqual({ save });
    expect(toText(save).length).toBeLessThan(15_000);
  });

  it("accepts stocks above any limit and fields without a farm", () => {
    const save = town();
    save.run.store.bread = 1e12;
    save.run.buildings.shift();
    expect(read(save)).toEqual({ save });
  });

  it.each<[string, (save: any) => void]>([
    ["extra field", s => (s.extra = 1)],
    ["extra field of the run", s => (s.run.extra = 1)],
    ["extra field in the store", s => (s.run.store.beer = 1)],
    ["extra setting", s => (s.settings.extra = true)],
    ["something in forever", s => (s.forever.renown = 1)],
    ["missing time of saving", s => delete s.savedAt],
    ["missing forever", s => delete s.forever],
    ["missing setting", s => delete s.settings.sound],
    ["missing gold", s => delete s.run.gold],
    ["missing good", s => delete s.run.store.flour],
    ["setting of the wrong type", s => (s.settings.sound = 1)],
    ["time of saving as text", s => (s.savedAt = "now")],
    ["no world", s => (s.run.world = "")],
    ["world as number", s => (s.run.world = 1)],
    ["seed with a fraction", s => (s.run.seed = 1.5)],
    ["negative seconds", s => (s.run.seconds = -1)],
    ["negative gold", s => (s.run.gold = -0.1)],
    ["infinite gold", s => (s.run.gold = Infinity)],
    ["gold that is not a number", s => (s.run.gold = NaN)],
    ["negative stock", s => (s.run.store.wheat = -1)],
    ["stock as text", s => (s.run.store.wheat = "1")],
    ["coordinate with a fraction", s => (s.run.land[2].q = 0.5)],
    ["coordinate as text", s => (s.run.buildings[0].hex.q = "0")],
    ["tile claimed twice", s => s.run.land.push({ q: 0, r: 0 })],
    ["unknown building", s => (s.run.buildings[0].type = "castle")],
    ["building named like a part of every object", s => (s.run.buildings[0].type = "toString")],
    ["two buildings on a tile", s => (s.run.buildings[1].hex = { q: 0, r: 0 })],
    ["building on unclaimed land", s => (s.run.buildings[1].hex = { q: 5, r: 5 })],
    ["two buildings with one id", s => (s.run.buildings[1].id = 1)],
    ["id that is not given out yet", s => (s.run.nextId = 2)],
    ["negative id", s => (s.run.buildings[0].id = -1)],
    ["level 0", s => (s.run.buildings[0].level = 0)],
    ["level with a fraction", s => (s.run.buildings[0].level = 1.5)],
    ["level for a building without levels", s => (s.run.buildings[1].level = 2)],
    ["negative yard", s => (s.run.buildings[0].yard = -1)],
    ["negative speed-up", s => (s.run.buildings[0].boost = -1)],
    ["version with a fraction", s => (s.version = 0.5)],
    ["negative version", s => (s.version = -1)],
    ["a version that never was", s => (s.version = 0)],
  ])("refuses a save with %s", (_, change) => {
    expect(spoiled(change)).toEqual({ why: "badData" });
  });

  it("says that a save of a newer game is too new, whatever is in it", () => {
    expect(spoiled(s => ((s.version = VERSION + 1), (s.renown = 5)))).toEqual({ why: "tooNew" });
  });

  it("lifts an old save to the current version", () => {
    // A made-up version 0: gold was called coins and there were no settings.
    const { settings, ...rest } = town();
    const { gold, ...run } = rest.run;
    const old = { ...rest, version: 0, run: { ...run, coins: gold } };
    LIFTS[0] = data => {
      const { coins, ...run } = data.run as Record<string, unknown>;
      return { ...data, run: { ...run, gold: coins }, settings };
    };
    try {
      expect(fromText(forge(old))).toEqual({ save: town() });
      expect(fromText(forge({ ...old, run: { ...old.run, coins: -1 } }))).toEqual({ why: "badData" });
    } finally {
      LIFTS[0] = null;
    }
  });
});
