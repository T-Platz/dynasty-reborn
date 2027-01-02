/**
 * Turns fingers into gestures. `createGestures` is pure: events with a time go in, gestures come out.
 * `connectGestures` at the end ties it to an element of the page.
 *
 * All positions are points on the screen, all times going in are milliseconds.
 */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface FingerEvent extends Point {
  kind: "down" | "move" | "up" | "cancel";
  id: number;
  time: number;
  /** With "down": the browser knows of no other finger on the screen. */
  alone?: boolean;
}

/**
 * Every touch starts with "down" and ends with "up", when the last finger has left. In between comes at most one hold,
 * or any number of grabs, drags and zooms. A tap comes the moment its finger leaves, after the "up" if it was the last.
 */
export type Gesture =
  | { kind: "down" }
  /** `speed` of the finger in points per second, zero if the map should not glide. */
  | { kind: "up"; at: Point; speed: Point }
  /**
   * Where the finger came down. The second of two quick taps is a tap like any other, and so is the one of a second
   * finger: whoever taps fast with two thumbs puts one down before the other has left.
   */
  | { kind: "tap"; at: Point }
  /**
   * `at` stays where the finger came down, `finger` is where it is now. `seconds` count from the start of the hold.
   * "lost": the system took the finger away, so nothing should be chosen.
   */
  | { kind: "hold"; stage: "start" | "on" | "end" | "lost"; at: Point; finger: Point; seconds: number }
  /** One or two fingers take hold of the map. Comes again when their number changes. */
  | { kind: "grab"; fingers: Point[] }
  /** The same fingers, moved. */
  | { kind: "drag"; fingers: Point[] }
  /** One-thumb zoom around `at`. `factor` since the last report, above 1 is closer. */
  | { kind: "zoom"; at: Point; factor: number };

export interface Gestures {
  finger(event: FingerEvent): void;
  /** Call it for every picture while `busy`: a finger that does not move sends no events. */
  tick(time: number): void;
  /** All fingers are gone without a trace, for example because the page was hidden. */
  lose(time: number): void;
  readonly busy: boolean;
}

/** A third of a second, as in the plan. iOS waits half a second, which feels slow for an action that is used often. */
const HOLD_AFTER = 333;
/** A resting thumb rolls by a few points. iOS starts to scroll after 10 as well. */
const TOLERANCE = 10;
/** Less for two fingers, because they nearly always want to pinch. */
const PINCH_TOLERANCE = 4;
/** More for the second of two quick taps: whoever taps fast is less exact, and a zoom by accident is annoying. */
const SECOND_TOLERANCE = 16;
/** A quick tap is over after about a tenth of a second. Until then, it may slip even further without becoming a zoom. */
const QUICK = { ms: 150, slips: 24 };
/** Like the double tap of Android and iOS: this soon after the last tap, and this close to it. */
const SECOND_WITHIN = 300;
const SECOND_NEAR = 45;
/** Points of thumb movement that double the size. From 4 to 14 tiles then takes 235 points, one comfortable sweep. */
const ZOOM_DOUBLES = 130;
/** The speed is measured over this last part of the movement. Shorter trembles, longer feels late. */
const SPEED_OVER = 80;
/** A finger that rested this long before it left was put down on purpose, not flicked. Events come every 8 to 17 ms. */
const REST = 60;
/** After a pinch, two fingers never leave at the same moment. What the last one does until then is no flick. */
const PINCH_ENDS = 100;
/** Points per second. The map then glides for one and a half screen widths, more only makes you lose your way. */
const FASTEST = 2500;

const STILL: Point = { x: 0, y: 0 };
const length = (x: number, y: number) => Math.hypot(x, y);

interface Finger {
  id: number;
  start: Point;
  since: number;
  /** It came down right after a tap, on the same spot. */
  second: boolean;
  /** How far its spot on the map is still behind it, see `startDrag`. */
  behind: Point;
  /** Where it was when, oldest first. Never empty. */
  path: { x: number; y: number; time: number }[];
}

export function createGestures(report: (gesture: Gesture) => void, rushing: () => boolean = () => false): Gestures {
  /** In the order in which they came. Only the first two count, a third one waits until one of them leaves. */
  let fingers: Finger[] = [];
  let state: "pressed" | "held" | "drag" | "zoom" | "spent" = "spent";
  /** This touch only stops a gliding map. */
  let stops = false;
  let lastTap: { at: Point; time: number } | null = null;
  let heldAt = 0;
  let pinchedAt = -Infinity;
  let zoomY = 0;

  const now = (finger: Finger): Point => {
    const { x, y } = finger.path.at(-1)!;
    return { x, y };
  };
  const holdOf = (stage: "start" | "on" | "end" | "lost", finger: Finger, time: number): Gesture =>
    ({ kind: "hold", stage, at: finger.start, finger: now(finger), seconds: Math.max(0, time - heldAt) / 1000 });

  /** From where the finger came down to where it is. */
  function wayOf(finger: Finger) {
    const x = now(finger).x - finger.start.x;
    const y = now(finger).y - finger.start.y;
    return { x, y, points: length(x, y) };
  }
  const active = () => fingers.slice(0, 2);
  const isQuick = (finger: Finger, time: number) => time - finger.since < QUICK.ms;

  function toleranceOf(finger: Finger, time: number): number {
    if (finger.second) return isQuick(finger, time) ? QUICK.slips : SECOND_TOLERANCE;
    return fingers.length > 1 ? PINCH_TOLERANCE : TOLERANCE;
  }

  function grab() {
    state = "drag";
    for (const finger of fingers) finger.behind = STILL;
    report({ kind: "grab", fingers: active().map(now) });
  }

  function drag() {
    const spots = active().map(finger => {
      const { x, y } = now(finger);
      return { x: x - finger.behind.x, y: y - finger.behind.y };
    });
    report({ kind: "drag", fingers: spots });
  }

  /**
   * The map starts to move only after the tolerance, so it is late. Pass the one that held it back. It catches up during the next points, by half of
   * each: at once would be a visible jolt, and never would leave the touched spot beside the finger.
   */
  function startDrag(tolerance: number) {
    state = "drag";
    report({ kind: "grab", fingers: active().map(({ start }) => start) });
    for (const finger of active()) {
      const { x, y, points } = wayOf(finger);
      const late = points > tolerance ? Math.max(0, tolerance - (points - tolerance) / 2) / points : 1;
      finger.behind = { x: x * late, y: y * late };
    }
    drag();
  }

  function catchUp(points: number) {
    for (const finger of active()) {
      const late = length(finger.behind.x, finger.behind.y);
      const left = late ? Math.max(0, 1 - points / late) : 0;
      finger.behind = { x: finger.behind.x * left, y: finger.behind.y * left };
    }
  }

  function down({ id, x, y, time, alone }: FingerEvent) {
    // The "up" of an earlier finger got lost. Without this it would stay on the map forever and turn every drag into a pinch.
    if (fingers.length && (alone || fingers.some(finger => finger.id === id))) lose(time);
    const second = lastTap !== null && time - lastTap.time <= SECOND_WITHIN
      && length(x - lastTap.at.x, y - lastTap.at.y) <= SECOND_NEAR;
    fingers.push({ id, start: { x, y }, since: time, second, behind: STILL, path: [{ x, y, time }] });
    if (fingers.length === 1) {
      state = "pressed";
      pinchedAt = -Infinity;
      stops = rushing();
      report({ kind: "down" });
    } else if (fingers.length === 2 && (state === "drag" || state === "zoom")) {
      grab();
    }
  }

  function move({ id, x, y, time }: FingerEvent) {
    const finger = fingers.find(finger => finger.id === id);
    if (!finger) return;
    const before = now(finger);
    if (before.x === x && before.y === y) return;
    finger.path.push({ x, y, time });
    // The point just before the measured time stays, to measure from.
    while (finger.path.length > 2 && time - finger.path[1]!.time >= SPEED_OVER) finger.path.shift();

    const counts = active().includes(finger);
    if (state === "pressed" && counts) {
      const way = wayOf(finger);
      if (way.points <= toleranceOf(finger, time)) return;
      // Clearly sideways, it is a drag right after a tap. A thumb moves in a bow, so slanted still counts as up or down.
      if (finger.second && fingers.length === 1 && Math.abs(way.x) <= 2 * Math.abs(way.y)) {
        state = "zoom";
        zoomY = finger.start.y + way.y * (SECOND_TOLERANCE / way.points);
        zoom(finger);
      } else {
        startDrag(toleranceOf(finger, time));
      }
    } else if (state === "drag" && counts) {
      catchUp(length(x - before.x, y - before.y) / 2);
      drag();
    } else if (state === "zoom" && finger === fingers[0]) {
      zoom(finger);
    }
  }

  /** Down is closer, as in the map apps. */
  function zoom(finger: Finger) {
    const { y } = now(finger);
    report({ kind: "zoom", at: finger.start, factor: 2 ** ((y - zoomY) / ZOOM_DOUBLES) });
    zoomY = y;
  }

  function speedOf(finger: Finger, time: number): Point {
    const last = finger.path.at(-1)!;
    // A much older point is from before a pause, so it is only used if there is no other.
    const first = finger.path.slice(0, -1).find(at => last.time - at.time <= 1.5 * SPEED_OVER) ?? finger.path.at(-2);
    if (!first || time - last.time > REST || time - pinchedAt < PINCH_ENDS) return STILL;
    const seconds = (last.time - first.time) / 1000;
    // Events that arrive bundled can all carry the same time. That says nothing about the speed.
    if (seconds < 0.008) return STILL;
    const x = (last.x - first.x) / seconds;
    const y = (last.y - first.y) / seconds;
    const slower = Math.min(1, FASTEST / length(x, y));
    return { x: x * slower, y: y * slower };
  }

  function leave(id: number, time: number, lost: boolean) {
    const index = fingers.findIndex(finger => finger.id === id);
    if (index < 0) return;
    const finger = fingers[index]!;
    const was = state;
    // A tap that slipped: it moved the map a little, but must not throw it. The next one counts as a quick tap again.
    const slipped = was === "drag" && !lost && isQuick(finger, time) && wayOf(finger).points <= QUICK.slips;
    const taps = was === "pressed" && !lost && !stops;
    if (taps || slipped) lastTap = { at: finger.start, time };
    fingers.splice(index, 1);
    if (was === "held" && index === 0) {
      report(holdOf(lost ? "lost" : "end", finger, time));
      state = "spent";
    }
    if (fingers.length) {
      if (was === "drag" && index < 2) {
        pinchedAt = time;
        // Its path would mix what it did in the pinch with what comes now.
        for (const other of fingers) other.path = [other.path.at(-1)!];
        grab();
      }
    } else {
      state = "spent";
      report({ kind: "up", at: now(finger), speed: was === "drag" && !lost && !slipped ? speedOf(finger, time) : STILL });
    }
    if (taps) report({ kind: "tap", at: finger.start });
  }

  function tick(time: number) {
    const finger = fingers[0];
    if (!finger) return;
    if (state === "held") report(holdOf("on", finger, time));
    else if (state === "pressed" && fingers.some(({ since }) => time - since >= HOLD_AFTER)) {
      // Two resting fingers are about to pinch.
      if (fingers.length > 1) return startDrag(PINCH_TOLERANCE);
      state = "held";
      heldAt = time;
      report(holdOf("start", finger, time));
    }
  }

  function lose(time: number) {
    while (fingers.length) leave(fingers.at(-1)!.id, time, true);
  }

  return {
    finger(event) {
      if (event.kind === "down") return down(event);
      if (event.kind === "cancel") return leave(event.id, event.time, true);
      move(event);
      if (event.kind === "move") return;
      // On a busy phone, no picture was drawn since the hold was due.
      if (state === "pressed") tick(event.time);
      leave(event.id, event.time, false);
    },
    tick,
    lose,
    get busy() { return fingers.length > 0; },
  };
}

/**
 * Listens to the fingers on an element and keeps the browser from using them itself. Returns a function that ends this.
 * `rushing` says whether the map moves so fast that a touch means "stop" and not "tap this".
 */
export function connectGestures(element: HTMLElement, report: (gesture: Gesture) => void, rushing?: () => boolean): () => void {
  const gestures = createGestures(report, rushing);
  const ending = new AbortController();
  const { signal } = ending;
  let waiting = false;
  /** When the newest finger came down. */
  let newest = 0;

  function watch() {
    if (waiting || !gestures.busy || signal.aborted) return;
    waiting = true;
    // After a hiccup, a picture can come before the "up" that waits in line, and a tap would become a hold.
    // The detour lets the waiting events go first.
    requestAnimationFrame(time => setTimeout(() => {
      waiting = false;
      if (signal.aborted) return;
      gestures.tick(time);
      watch();
    }));
  }

  function pass(kind: FingerEvent["kind"], event: PointerEvent) {
    gestures.finger({ kind, id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, alone: event.isPrimary });
  }

  element.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    newest = event.timeStamp;
    pass("down", event);
    watch();
  }, { signal });
  // On the window, because a mouse may leave the element while its button is down.
  window.addEventListener("pointermove", event => {
    // A mouse whose button was let go outside the page.
    if (event.pointerType === "mouse" && event.buttons === 0) pass("cancel", event);
    else pass("move", event);
  }, { signal });
  window.addEventListener("pointerup", event => pass("up", event), { signal });
  window.addEventListener("pointercancel", event => pass("cancel", event), { signal });

  const lose = () => gestures.lose(performance.now());
  window.addEventListener("blur", lose, { signal });
  document.addEventListener("visibilitychange", () => document.hidden && lose(), { signal });
  // Second safety net for a lost "up": the older touch events know how many fingers are really left.
  for (const end of ["touchend", "touchcancel"] as const) {
    // Not at once: it must come after the "up" that belongs to it, whatever the order of the browser is.
    window.addEventListener(end, event => {
      if (event.touches.length === 0) setTimeout(() => event.timeStamp >= newest && lose());
    }, { signal });
  }

  // What the browser would do with the same fingers. Safari on the iPhone does not stop everything for `touch-action`:
  // its magnifier and its zoom on a double tap need the refusal at touchstart.
  const refuse = (event: Event) => event.cancelable && event.preventDefault();
  Object.assign(element.style, { touchAction: "none", userSelect: "none", webkitUserSelect: "none", webkitTouchCallout: "none" });
  for (const kind of ["touchstart", "touchmove", "contextmenu"]) {
    element.addEventListener(kind, refuse, { passive: false, signal });
  }
  // Safari's own pinch. On the whole page, because two fingers on a menu would zoom the game as well.
  for (const kind of ["gesturestart", "gesturechange"]) {
    document.addEventListener(kind, refuse, { passive: false, signal });
  }

  return () => {
    lose();
    ending.abort();
  };
}
