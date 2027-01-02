/**
 * Decides what a tap means: exactly one mode is active and gets the taps and holds. Without 3D.
 *
 *   const modes = createModes(done => lookMode(…), picker.tileAt);
 *   connectGestures(canvas, gesture => { camera.handle(gesture); modes.gesture(gesture); }, () => camera.rushing);
 *
 * Every mode is made anew when it starts, so it begins with a clean state. The function that makes it gets
 * what the mode needs from the code around it, and `done`, with which the mode leaves by itself:
 *
 *   modes.start(done => {
 *     view.show("fits", fittingTiles(island, run, type));
 *     return {
 *       tap: hex => { … done(); },
 *       leave: () => view.show("fits", []),      // tidies up, however the mode ends
 *     };
 *   });
 *
 * `done` leads back to the first mode, the one for looking around, as does `modes.stop()` from outside. Both only
 * end what is still running: a `done` that is called late, for example by a button that is gone, changes nothing.
 * Starting a mode while another is active ends that one first. If ending or making a mode throws, the first mode
 * takes over, so that taps never go nowhere, and the error goes on to the caller.
 *
 * A tap also comes as the first half of "tap, touch again and drag", so on the map alone it must never cost anything.
 */
import type { Hex } from "../grid/hex";
import type { Gesture } from "./gestures";

export type HoldStage = Extract<Gesture, { kind: "hold" }>["stage"];

export interface Mode {
  /** `null`: the tap was on the sea. */
  tap(hex: Hex | null): void;
  /**
   * A finger rests on a tile: "start", then "on" again and again while it stays, then "end" when it leaves, each
   * with the seconds so far. Or "lost" instead of "end": the system took the finger away, so end what the hold does
   * and choose nothing. A mode gets only holds that began while it was active, and may miss the end of one if it
   * is left before.
   */
  hold?(hex: Hex, seconds: number, stage: HoldStage): void;
  /** The mode ends. Takes away what it showed. */
  leave(): void;
}

export type MakeMode = (done: () => void) => Mode;

export function createModes(first: MakeMode, tileAt: (x: number, y: number) => Hex | null) {
  let mode: Mode | null = null;
  /** Counts the changes, so that what belongs to an earlier mode can be told apart. */
  let turn = 0;
  /** The tile of the hold that is running, and the turn in which it began. */
  let held: { hex: Hex; turn: number } | null = null;

  function start(make: MakeMode): void {
    try {
      change(make);
    } catch (error) {
      if (mode === null) change(first);
      throw error;
    }
  }

  function change(make: MakeMode): void {
    const mine = ++turn;
    const old = mode;
    mode = null;
    old?.leave();
    // Tidying up may have started a mode of its own. That one stays.
    if (mine !== turn) return;
    const made = make(() => {
      if (mine === turn) start(first);
    });
    // And the new one may be done as soon as it is made.
    if (mine === turn) mode = made;
    else made.leave();
  }
  start(first);

  return {
    start,
    /** Back to looking around. */
    stop: () => start(first),

    /** Give it every gesture. Taps and holds go to the active mode, the rest is the camera's business. */
    gesture(gesture: Gesture): void {
      if (gesture.kind === "tap") {
        mode?.tap(tileAt(gesture.at.x, gesture.at.y));
      } else if (gesture.kind === "hold") {
        if (gesture.stage === "start") {
          const hex = tileAt(gesture.at.x, gesture.at.y);
          held = hex && { hex, turn };
        }
        if (held?.turn === turn) mode?.hold?.(held.hex, gesture.seconds, gesture.stage);
        if (gesture.stage === "end" || gesture.stage === "lost") held = null;
      }
    },
  };
}

export type Modes = ReturnType<typeof createModes>;
