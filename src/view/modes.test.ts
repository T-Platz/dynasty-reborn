import { describe, expect, it } from "vitest";
import type { Hex } from "../grid/hex";
import type { Gesture } from "./gestures";
import { createModes, type MakeMode } from "./modes";

/** The tile of a point is its x. A negative x is the sea. */
const tileAt = (x: number): Hex | null => (x < 0 ? null : { q: x, r: 0 });

const tap = (x: number): Gesture => ({ kind: "tap", at: { x, y: 0 } });
const hold = (stage: "start" | "on" | "end" | "lost", seconds: number, x = 1): Gesture =>
  ({ kind: "hold", stage, seconds, at: { x, y: 0 }, finger: { x: x + 30, y: 0 } });

/** Modes that write down what happens to them. */
function setup() {
  const log: string[] = [];
  const done: Record<string, () => void> = {};
  const mode = (name: string): MakeMode => leave => {
    log.push(`${name} starts`);
    done[name] = leave;
    return {
      tap: hex => log.push(`${name} tap ${hex?.q ?? "sea"}`),
      hold: (hex, seconds, stage) => log.push(`${name} hold ${hex.q} ${seconds} ${stage}`),
      leave: () => log.push(`${name} leaves`),
    };
  };
  const modes = createModes(mode("look"), tileAt);
  const happened = () => log.splice(0);
  happened();
  return { modes, mode, done, happened };
}

describe("modes", () => {
  it("gives taps and holds to the one active mode", () => {
    const { modes, happened } = setup();
    for (const gesture of [tap(3), tap(-1), hold("start", 0), hold("on", 0.5), hold("end", 0.7)]) modes.gesture(gesture);
    expect(happened()).toEqual([
      "look tap 3", "look tap sea", "look hold 1 0 start", "look hold 1 0.5 on", "look hold 1 0.7 end",
    ]);
    for (const gesture of [{ kind: "down" }, { kind: "drag", fingers: [] }] as Gesture[]) modes.gesture(gesture);
    expect(happened()).toEqual([]);
  });

  it("tidies up after the old mode, also when a mode starts while another is active", () => {
    const { modes, mode, happened } = setup();
    modes.start(mode("place"));
    modes.start(mode("claim"));
    modes.gesture(tap(2));
    modes.stop();
    expect(happened()).toEqual([
      "look leaves", "place starts", "place leaves", "claim starts", "claim tap 2", "claim leaves", "look starts",
    ]);
  });

  it("lets a mode leave by itself, but only while it is active", () => {
    const { modes, mode, done, happened } = setup();
    modes.start(mode("place"));
    happened();
    done.place!();
    done.place!();
    expect(happened()).toEqual(["place leaves", "look starts"]);
    modes.start(mode("claim"));
    happened();
    done.place!();
    done.look!();
    expect(happened()).toEqual([]);
  });

  it("drops the rest of a hold when the mode changes", () => {
    const { modes, mode, happened } = setup();
    modes.gesture(hold("start", 0));
    modes.start(mode("place"));
    happened();
    for (const gesture of [hold("on", 1), hold("end", 2)]) modes.gesture(gesture);
    expect(happened()).toEqual([]);
    modes.gesture(hold("start", 0));
    expect(happened()).toEqual(["place hold 1 0 start"]);
    // Back to the mode in which this hold never began.
    modes.stop();
    happened();
    modes.gesture(hold("end", 1));
    expect(happened()).toEqual([]);
  });

  it("says when a hold is lost, and ignores holds on the sea", () => {
    const { modes, happened } = setup();
    for (const gesture of [hold("start", 0), hold("lost", 0.4), hold("on", 0.5)]) modes.gesture(gesture);
    // After "lost", nothing more comes of this hold.
    expect(happened()).toEqual(["look hold 1 0 start", "look hold 1 0.4 lost"]);
    for (const gesture of [hold("start", 0, -1), hold("on", 1, -1), hold("end", 1, -1)]) modes.gesture(gesture);
    expect(happened()).toEqual([]);
  });

  it("falls back to the first mode when ending or making a mode throws", () => {
    const { modes, mode, happened } = setup();
    const fail = () => {
      throw new Error("broken");
    };
    expect(() => modes.start(fail)).toThrow("broken");
    modes.gesture(tap(1));
    expect(happened()).toEqual(["look leaves", "look starts", "look tap 1"]);

    modes.start(() => ({ tap: () => {}, leave: fail }));
    happened();
    expect(() => modes.start(mode("next"))).toThrow("broken");
    modes.gesture(tap(2));
    expect(happened()).toEqual(["look starts", "look tap 2"]);

    modes.start(() => ({ tap: () => {}, leave: fail }));
    happened();
    expect(() => modes.stop()).toThrow("broken");
    modes.gesture(tap(3));
    expect(happened()).toEqual(["look starts", "look tap 3"]);
  });

  it("stays right when tidying up or making a mode starts another one", () => {
    const { modes, mode, happened } = setup();
    // A mode that has nothing to do and leaves at once.
    modes.start(done => {
      done();
      return mode("empty")(done);
    });
    expect(happened()).toEqual(["look leaves", "look starts", "empty starts", "empty leaves"]);
    modes.start(() => ({ tap: () => {}, leave: () => modes.start(mode("next")) }));
    happened();
    modes.start(mode("lost"));
    modes.gesture(tap(1));
    expect(happened()).toEqual(["next starts", "next tap 1"]);
  });
});
