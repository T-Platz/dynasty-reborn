/**
 * A save as a text that can be copied: a prefix, the content and a check number, all in letters and digits,
 * which no chat or notes app changes. The content is JSON, with the land and the buildings as plain lists
 * so that a large town stays short.
 */
import { BUILDINGS, type BuildingType } from "../data/buildings";
import { GOODS } from "../data/goods";
import { hexKey, type Hex } from "../grid/hex";
import type { Building, Run, Save, Why } from "./types";

type Data = Record<string, unknown>;

/** Entry n lifts the content of version n to version n + 1. There never was a version 0. */
export const LIFTS: (((old: Data) => Data) | null)[] = [null];

/** The version of the saves that this game writes. */
export const VERSION = LIFTS.length;

const PREFIX = "DR";
const SAVE = new RegExp(`${PREFIX}[0-9A-Za-z]*`, "g");
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const CHECK_LENGTH = 6;

/** Every field is written by name, so that nothing else gets into a save. */
export function toText({ version, savedAt, run, settings }: Save): string {
  const { world, seed, seconds, gold, store, land, buildings, nextId } = run;
  const { sound, lessMotion } = settings;
  return seal({
    version,
    savedAt,
    run: {
      world,
      seed,
      seconds,
      gold,
      store: Object.fromEntries(GOODS.map(good => [good, store[good]])),
      land: land.flatMap(({ q, r }) => [q, r]),
      buildings: buildings.map(b => [b.id, b.type, b.hex.q, b.hex.r, b.level, b.yard, b.boost]),
      nextId,
    },
    forever: {},
    settings: { sound, lessMotion },
  });
}

/** Puts any content into the form of a save, without looking at it. */
export function seal(content: unknown): string {
  // `encode` takes 7 bits per character. JSON can write all others as escapes.
  const json = JSON.stringify(content).replace(/[\u0080-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  const body = encode(json);
  return PREFIX + body + checkNumber(body);
}

export function fromText(text: string): { save: Save } | { why: Why } {
  // Pasted texts gain spaces, line breaks, ">" marks and invisible characters, and words or quotes around the save.
  // The longest run of letters and digits that starts with the prefix is taken. The check number protects it.
  const runs = text.replace(/[\s\p{Cf}>]/gu, "").match(SAVE);
  if (!runs) return { why: "notASave" };
  const line = runs.reduce((longest, run) => (run.length > longest.length ? run : longest));
  const body = line.slice(PREFIX.length, -CHECK_LENGTH);
  if (line.slice(PREFIX.length + body.length) !== checkNumber(body)) return { why: "damaged" };
  try {
    let data: unknown = JSON.parse(decode(body));
    if (!isObject(data) || !isCount(data.version)) return { why: "badData" };
    if (data.version > VERSION) return { why: "tooNew" };
    for (let version = data.version; version < VERSION; version += 1) {
      const lift = LIFTS[version];
      if (!lift) return { why: "badData" };
      data = { ...lift(data as Data), version: version + 1 };
    }
    const save = unpack(data);
    return save ? { save } : { why: "badData" };
  } catch {
    return { why: "badData" }; // not JSON, or nothing that an old version could have written
  }
}

/** FNV-1a. Any single changed sign changes the result. */
function checkNumber(body: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < body.length; i += 1) hash = Math.imul(hash ^ body.charCodeAt(i), 0x01000193) >>> 0;
  return write(hash, CHECK_LENGTH);
}

/** A whole number in base 62, filled up with zeros to `length`. */
function write(value: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i += 1) {
    text = DIGITS[value % 62]! + text;
    value = Math.floor(value / 62);
  }
  return text;
}

/** Every 5 ASCII characters, 7 bits each, become 6 digits. A shorter last group gets one digit more than it has characters. */
function encode(ascii: string): string {
  let text = "";
  for (let start = 0; start < ascii.length; start += 5) {
    const group = ascii.slice(start, start + 5);
    let value = 0;
    for (let i = 0; i < group.length; i += 1) value = value * 128 + group.charCodeAt(i);
    text += write(value, group.length + 1);
  }
  return text;
}

function decode(text: string): string {
  let ascii = "";
  for (let start = 0; start < text.length; start += 6) {
    const digits = text.slice(start, start + 6);
    let value = 0;
    for (const digit of digits) value = value * 62 + DIGITS.indexOf(digit);
    let group = "";
    for (let i = 1; i < digits.length; i += 1) {
      group = String.fromCharCode(value % 128) + group;
      value = Math.floor(value / 128);
    }
    ascii += group;
  }
  return ascii;
}

function isObject(value: unknown): value is Data {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** An object with exactly these fields, none more and none less. */
function hasExactly(value: unknown, fields: readonly string[]): value is Data {
  return isObject(value) && Object.keys(value).length === fields.length && fields.every(f => Object.hasOwn(value, f));
}

function isWhole(value: unknown): value is number {
  return Number.isSafeInteger(value);
}

function isCount(value: unknown): value is number {
  return isWhole(value) && value >= 0;
}

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isBuildingType(value: unknown): value is BuildingType {
  return typeof value === "string" && Object.hasOwn(BUILDINGS, value);
}

function unpack(data: unknown): Save | null {
  if (!hasExactly(data, ["version", "savedAt", "run", "forever", "settings"])) return null;
  const { version, savedAt, forever, settings } = data;
  if (!isAmount(savedAt) || !hasExactly(forever, []) || !hasExactly(settings, ["sound", "lessMotion"])) return null;
  const { sound, lessMotion } = settings;
  if (typeof sound !== "boolean" || typeof lessMotion !== "boolean") return null;
  const run = unpackRun(data.run);
  return run && { version: version as number, savedAt, run, forever, settings: { sound, lessMotion } };
}

/** Whether the buildings follow their placement rules needs the island and is not checked here. */
function unpackRun(data: unknown): Run | null {
  if (!hasExactly(data, ["world", "seed", "seconds", "gold", "store", "land", "buildings", "nextId"])) return null;
  const { world, seed, seconds, gold, store, nextId } = data;
  if (typeof world !== "string" || world === "" || !isWhole(seed)) return null;
  if (!isAmount(seconds) || !isAmount(gold) || !isCount(nextId)) return null;
  // A stock above its limit is fine: a storehouse may have been removed.
  if (!hasExactly(store, GOODS) || !GOODS.every(good => isAmount(store[good]))) return null;

  const numbers = data.land;
  if (!Array.isArray(numbers) || numbers.length % 2 !== 0 || !numbers.every(isWhole)) return null;
  const land: Hex[] = [];
  for (let i = 0; i < numbers.length; i += 2) land.push({ q: numbers[i]!, r: numbers[i + 1]! });
  const free = new Set(land.map(hexKey));
  if (free.size !== land.length) return null;

  if (!Array.isArray(data.buildings)) return null;
  const buildings: Building[] = [];
  const ids = new Set<number>();
  for (const entry of data.buildings) {
    if (!Array.isArray(entry) || entry.length !== 7) return null;
    const [id, type, q, r, level, yard, boost] = entry as unknown[];
    if (!isCount(id) || id >= nextId || ids.has(id) || !isBuildingType(type)) return null;
    if (!isCount(level) || level < 1 || (level > 1 && !BUILDINGS[type].levels)) return null;
    if (!isWhole(q) || !isWhole(r) || !isAmount(yard) || !isAmount(boost)) return null;
    const hex = { q, r };
    if (!free.delete(hexKey(hex))) return null; // not claimed, or already built on
    ids.add(id);
    buildings.push({ id, type, hex, level, yard, boost });
  }

  return { world, seed, seconds, gold, store: store as Run["store"], land, buildings, nextId };
}
