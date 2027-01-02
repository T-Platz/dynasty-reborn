import { describe, expect, it } from "vitest";
import { createGestures, type FingerEvent, type Gesture, type Point } from "./gestures";

/** Records everything that is reported, and plays fingers with a picture every 16 ms in between, like the page does. */
function setup({ rushing = () => false, picture = 16 }: { rushing?: () => boolean; picture?: number } = {}) {
  const all: Gesture[] = [];
  const gestures = createGestures(gesture => all.push(gesture), rushing);
  let time = 1000;
  const send = (kind: FingerEvent["kind"], id: number, x: number, y: number, alone = false) =>
    gestures.finger({ kind, id, x, y, time, alone });
  function wait(ms: number) {
    for (const end = time + ms; time < end;) {
      time = Math.min(end, time + picture);
      if (gestures.busy) gestures.tick(time);
    }
  }
  /** Moves fingers along straight lines, one event each every 8 ms. */
  function move(ms: number, ...ways: { id: number; from: Point; to: Point }[]) {
    const steps = Math.round(ms / 8);
    for (let step = 1; step <= steps; step++) {
      time += 8;
      for (const { id, from, to } of ways) {
        send("move", id, from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps);
      }
      gestures.tick(time);
    }
  }
  function tap(x: number, y: number, ms = 60) {
    send("down", 1, x, y);
    wait(ms);
    send("up", 1, x, y);
  }
  return {
    all, gestures, send, wait, move, tap,
    get time() { return time; }, set time(value) { time = value; },
    /** The kinds in order, repeated ones once. */
    get kinds() { return all.map(({ kind }) => kind).filter((kind, i, kinds) => kind !== kinds[i - 1]); },
    of: <K extends Gesture["kind"]>(kind: K) => all.filter((gesture): gesture is Extract<Gesture, { kind: K }> => gesture.kind === kind),
  };
}

const speed = ({ of }: ReturnType<typeof setup>) => of("up").at(-1)!.speed;
const a = { x: 100, y: 400 }, b = { x: 300, y: 400 };

describe("tap", () => {
  it("is reported the moment the finger leaves", () => {
    const hand = setup();
    hand.tap(200, 300);
    expect(hand.kinds).toEqual(["down", "up", "tap"]);
    expect(hand.of("tap")).toEqual([{ kind: "tap", at: { x: 200, y: 300 } }]);
  });

  it("allows a finger that rolls a little, and keeps to where it came down", () => {
    const hand = setup();
    hand.send("down", 1, 200, 300);
    hand.move(80, { id: 1, from: { x: 200, y: 300 }, to: { x: 205, y: 307 } });
    hand.send("up", 1, 205, 307);
    expect(hand.kinds).toEqual(["down", "up", "tap"]);
    expect(hand.of("tap")[0]!.at).toEqual({ x: 200, y: 300 });
  });

  it("counts every one of ten quick taps", () => {
    const hand = setup();
    for (let i = 0; i < 10; i++) {
      hand.tap(200 + (i % 3) * 4, 300);
      hand.wait(70);
    }
    expect(hand.of("tap")).toHaveLength(10);
    expect(hand.of("zoom")).toHaveLength(0);
  });

  it("survives a slip while tapping fast", () => {
    const hand = setup();
    for (const [x, y] of [[0, 0], [20, 5], [-4, 21], [3, -18], [0, 0]] as const) {
      hand.send("down", 1, 200, 300);
      hand.move(80, { id: 1, from: { x: 200, y: 300 }, to: { x: 200 + x, y: 300 + y } });
      hand.send("up", 1, 200 + x, 300 + y);
      hand.wait(100);
    }
    expect(hand.of("tap")).toHaveLength(5);
    expect(hand.kinds).not.toContain("grab");
  });

  it("does not throw the map when the first one slips, and the next is a quick tap again", () => {
    const hand = setup();
    for (let i = 0; i < 2; i++) {
      hand.send("down", 1, 200, 300);
      hand.move(80, { id: 1, from: { x: 200, y: 300 }, to: { x: 218, y: 300 } });
      hand.send("up", 1, 218, 300);
      hand.wait(100);
    }
    expect(hand.of("up").map(({ speed }) => speed)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
    expect(hand.of("tap")).toHaveLength(1);
  });

  it("counts two thumbs that overlap", () => {
    const hand = setup();
    hand.send("down", 0, 200, 300);
    for (let i = 1; i <= 20; i++) {
      hand.wait(40);
      hand.send("down", i, 200 + (i % 2) * 30, 300);
      hand.wait(40);
      hand.send("up", i - 1, 200 + ((i - 1) % 2) * 30, 302);
    }
    hand.send("up", 20, 200, 300);
    expect(hand.of("tap")).toHaveLength(21);
    expect(hand.kinds).toEqual(["down", "tap", "up", "tap"]);
  });

  it("only stops the map while it rushes", () => {
    let rushing = true;
    const hand = setup({ rushing: () => rushing });
    hand.tap(200, 300);
    expect(hand.kinds).toEqual(["down", "up"]);
    rushing = false;
    hand.tap(200, 300);
    expect(hand.of("tap")).toHaveLength(1);
  });
});

describe("hold", () => {
  it("starts after a third of a second, tells its duration and ends", () => {
    const hand = setup();
    hand.send("down", 1, 200, 300);
    hand.wait(300);
    expect(hand.of("hold")).toHaveLength(0);
    hand.wait(1100);
    hand.send("up", 1, 200, 300);
    const holds = hand.of("hold");
    expect(holds[0]).toMatchObject({ stage: "start", seconds: 0 });
    expect(holds.slice(1, -1).every(({ stage }) => stage === "on")).toBe(true);
    expect(holds.every(({ seconds }, i) => i === 0 || seconds >= holds[i - 1]!.seconds)).toBe(true);
    expect(holds.at(-1)).toMatchObject({ stage: "end" });
    expect(holds.at(-1)!.seconds).toBeCloseTo(1.05, 1);
    expect(hand.kinds).toEqual(["down", "hold", "up"]);
  });

  it("never drags the map, and tells where the finger went", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.wait(400);
    hand.move(200, { id: 1, from: a, to: b });
    hand.send("up", 1, b.x, b.y);
    expect(hand.kinds).toEqual(["down", "hold", "up"]);
    expect(hand.of("hold").at(-1)).toMatchObject({ stage: "end", at: a, finger: b });
    expect(speed(hand)).toEqual({ x: 0, y: 0 });
  });

  it("ignores a second finger, also after its own end", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.wait(400);
    hand.send("down", 2, 300, 400);
    hand.move(100, { id: 2, from: b, to: a });
    hand.send("up", 1, 100, 400);
    hand.move(100, { id: 2, from: a, to: b });
    hand.send("up", 2, 300, 400);
    expect(hand.kinds).toEqual(["down", "hold", "up"]);
    hand.tap(50, 50);
    expect(hand.of("tap")).toHaveLength(1);
  });

  it("is lost, not ended, when the system takes the finger", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.wait(400);
    hand.send("cancel", 1, 0, 0);
    expect(hand.of("hold").at(-1)).toMatchObject({ stage: "lost", finger: a });
  });

  it("is noticed even if no picture was drawn meanwhile", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.time += 700;
    hand.send("up", 1, 100, 400);
    expect(hand.of("hold").map(({ stage }) => stage)).toEqual(["start", "end"]);
    expect(hand.of("tap")).toHaveLength(0);
  });
});

describe("drag", () => {
  it("takes hold of the touched spot, catches up and then stays below the finger", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.move(300, { id: 1, from: a, to: b });
    expect(hand.of("grab")).toEqual([{ kind: "grab", fingers: [a] }]);
    const ways = hand.of("drag").map(({ fingers }) => fingers[0]!.x);
    expect(ways[0]! - a.x).toBeLessThan(6); // no jolt at the start
    expect(ways.every((x, i) => i === 0 || x > ways[i - 1]!)).toBe(true);
    expect(ways.at(-1)).toBe(b.x);
    hand.send("up", 1, b.x, b.y);
    expect(hand.kinds).toEqual(["down", "grab", "drag", "up"]);
  });

  it("gives the speed of the finger at the end", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.move(200, { id: 1, from: a, to: b });
    hand.send("up", 1, b.x, b.y);
    expect(speed(hand).x).toBeCloseTo(1000, 0);
    expect(speed(hand).y).toBeCloseTo(0);
  });

  it("does not glide if the finger rested before it left", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.move(200, { id: 1, from: a, to: b });
    hand.wait(100);
    hand.send("up", 1, b.x, b.y);
    expect(speed(hand)).toEqual({ x: 0, y: 0 });
  });

  it("measures a flick after a pause without the pause", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.move(100, { id: 1, from: a, to: { x: 150, y: 400 } });
    hand.wait(1000);
    hand.move(60, { id: 1, from: { x: 150, y: 400 }, to: { x: 210, y: 400 } });
    hand.send("up", 1, 210, 400);
    expect(speed(hand).x).toBeGreaterThan(900);
  });

  it("limits the speed", () => {
    const hand = setup();
    hand.send("down", 1, 20, 800);
    hand.move(40, { id: 1, from: { x: 20, y: 800 }, to: { x: 380, y: 100 } });
    hand.send("up", 1, 380, 100);
    expect(Math.hypot(speed(hand).x, speed(hand).y)).toBeCloseTo(2500, 0);
  });

  it("works with five events per second", () => {
    const hand = setup({ picture: 200 });
    hand.send("down", 1, 100, 400);
    hand.wait(200);
    hand.send("move", 1, 200, 400);
    hand.wait(200);
    hand.send("move", 1, 300, 400);
    hand.time += 10;
    hand.send("up", 1, 300, 400);
    expect(hand.of("hold")).toHaveLength(0);
    expect(hand.of("drag").at(-1)!.fingers).toEqual([b]);
    expect(speed(hand).x).toBeCloseTo(500, 0);
  });

  it("does not invent a speed when all events arrive with the same time", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    for (let x = 110; x <= 300; x += 10) hand.send("move", 1, x, 400);
    hand.send("up", 1, 300, 400);
    expect(hand.of("drag").at(-1)!.fingers).toEqual([b]);
    expect(speed(hand)).toEqual({ x: 0, y: 0 });
  });

  it("uses the last way of a finger that is only told when it leaves", () => {
    const hand = setup();
    hand.send("down", 1, 100, 400);
    hand.time += 100;
    hand.send("up", 1, 300, 400);
    expect(hand.kinds).toEqual(["down", "grab", "drag", "up"]);
    expect(hand.of("drag").at(-1)!.fingers).toEqual([b]);
  });
});

describe("pinch", () => {
  it("grabs again whenever the number of fingers changes, always where they are", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.move(100, { id: 1, from: a, to: { x: 140, y: 400 } });
    hand.send("down", 2, b.x, b.y);
    hand.move(100, { id: 1, from: { x: 140, y: 400 }, to: a }, { id: 2, from: b, to: { x: 350, y: 400 } });
    hand.send("up", 1, a.x, a.y);
    hand.move(200, { id: 2, from: { x: 350, y: 400 }, to: b });
    hand.send("up", 2, b.x, b.y);
    expect(hand.of("grab").map(({ fingers }) => fingers)).toEqual([
      [a],
      [{ x: 140, y: 400 }, b],
      [{ x: 350, y: 400 }],
    ]);
    expect(hand.of("drag").at(-1)!.fingers).toEqual([b]);
    expect(hand.of("tap")).toHaveLength(0);
    expect(speed(hand).x).toBeCloseTo(-250, 0); // enough time has passed since the pinch
  });

  it("does not glide when the fingers leave one after the other", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.send("down", 2, b.x, b.y);
    hand.move(100, { id: 1, from: a, to: { x: 50, y: 300 } }, { id: 2, from: b, to: { x: 350, y: 300 } });
    hand.send("up", 1, 50, 300);
    hand.move(40, { id: 2, from: { x: 350, y: 300 }, to: { x: 390, y: 260 } });
    hand.send("up", 2, 390, 260);
    expect(hand.of("tap")).toHaveLength(0);
    expect(speed(hand)).toEqual({ x: 0, y: 0 });
  });

  it("starts without a jolt, and ends with both spots below the fingers", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.send("down", 2, b.x, b.y);
    hand.move(400, { id: 1, from: a, to: { x: 60, y: 400 } }, { id: 2, from: b, to: { x: 340, y: 400 } });
    expect(hand.of("grab")).toEqual([{ kind: "grab", fingers: [a, b] }]);
    const [first, last] = [hand.of("drag")[0]!, hand.of("drag").at(-1)!];
    expect(a.x - first.fingers[0]!.x).toBeLessThan(3);
    expect(last.fingers).toEqual([{ x: 60, y: 400 }, { x: 340, y: 400 }]);
  });

  it("begins also with two fingers that rest first, and then is no tap", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.wait(50);
    hand.send("down", 2, b.x, b.y);
    hand.wait(400);
    hand.send("up", 2, b.x, b.y);
    hand.send("up", 1, a.x, a.y);
    expect(hand.kinds).toEqual(["down", "grab", "drag", "grab", "up"]);
  });

  it("ignores a third finger until one of the two leaves", () => {
    const hand = setup();
    const c = { x: 200, y: 700 };
    hand.send("down", 1, a.x, a.y);
    hand.send("down", 2, b.x, b.y);
    hand.send("down", 3, c.x, c.y);
    hand.move(50, { id: 3, from: c, to: { x: 200, y: 600 } });
    expect(hand.of("drag")).toHaveLength(0);
    hand.move(50, { id: 1, from: a, to: { x: 50, y: 400 } });
    expect(hand.of("grab").at(-1)!.fingers).toEqual([a, b]);
    hand.send("up", 1, 50, 400);
    expect(hand.of("grab").at(-1)!.fingers).toEqual([b, { x: 200, y: 600 }]);
  });
});

describe("one-thumb zoom", () => {
  function tapTapDrag(to: Point) {
    const hand = setup();
    hand.tap(200, 400);
    hand.wait(100);
    hand.send("down", 1, 205, 405);
    hand.move(200, { id: 1, from: { x: 205, y: 405 }, to });
    hand.send("up", 1, to.x, to.y);
    return hand;
  }
  const factor = (hand: ReturnType<typeof setup>) => hand.of("zoom").reduce((all, { factor }) => all * factor, 1);

  it("gets closer when the thumb moves down, and farther when it moves up", () => {
    const closer = tapTapDrag({ x: 205, y: 405 + 150 });
    expect(closer.kinds).toEqual(["down", "up", "tap", "down", "zoom", "up"]);
    expect(closer.of("zoom")[0]!.at).toEqual({ x: 205, y: 405 });
    expect(closer.of("zoom")[0]!.factor).toBeLessThan(1.1); // no jolt at the start
    expect(factor(closer)).toBeGreaterThan(1.9);
    expect(factor(closer)).toBeLessThan(2.2);
    expect(factor(tapTapDrag({ x: 205, y: 405 - 150 }))).toBeCloseTo(1 / factor(closer));
    expect(speed(closer)).toEqual({ x: 0, y: 0 });
  });

  it("follows the bow of a thumb, but drags when the movement is clearly sideways", () => {
    expect(tapTapDrag({ x: 120, y: 300 }).of("zoom").length).toBeGreaterThan(0);
    expect(tapTapDrag({ x: 350, y: 420 }).kinds).toEqual(["down", "up", "tap", "down", "grab", "drag", "up"]);
  });

  it("does not jolt the map when the drag begins right after a tap", () => {
    for (const ms of [100, 200, 400, 800]) {
      const hand = setup();
      hand.tap(200, 400);
      hand.wait(100);
      hand.send("down", 1, 200, 400);
      hand.move(ms, { id: 1, from: { x: 200, y: 400 }, to: { x: 320, y: 400 } });
      expect(hand.of("drag")[0]!.fingers[0]!.x - 200, `${ms} ms`).toBeLessThan(12);
      expect(hand.of("drag").at(-1)!.fingers[0]!.x).toBe(320);
    }
  });

  it("needs a second touch that is soon and near", () => {
    for (const [pause, x] of [[500, 200], [100, 300]] as const) {
      const hand = setup();
      hand.tap(200, 400);
      hand.wait(pause);
      hand.send("down", 1, x, 400);
      hand.move(100, { id: 1, from: { x, y: 400 }, to: { x, y: 500 } });
      expect(hand.of("zoom")).toHaveLength(0);
      expect(hand.of("drag").length).toBeGreaterThan(0);
    }
  });

  it("zooms just as far if a slow phone reports the whole movement at once", () => {
    const slow = setup();
    slow.tap(200, 400);
    slow.wait(100);
    slow.send("down", 1, 205, 405);
    slow.time += 200;
    slow.send("move", 1, 205, 555);
    expect(factor(slow)).toBeCloseTo(factor(tapTapDrag({ x: 205, y: 555 })));
  });

  it("becomes a pinch with a second finger", () => {
    const hand = setup();
    hand.tap(200, 400);
    hand.wait(100);
    hand.send("down", 1, 200, 400);
    hand.move(100, { id: 1, from: { x: 200, y: 400 }, to: { x: 200, y: 500 } });
    hand.send("down", 2, 300, 400);
    expect(hand.of("grab").at(-1)!.fingers).toEqual([{ x: 200, y: 500 }, { x: 300, y: 400 }]);
  });
});

describe("unclean input", () => {
  it("forgets a finger whose end got lost", () => {
    for (const again of [{ id: 2, alone: true }, { id: 1, alone: false }]) {
      const hand = setup();
      hand.send("down", 1, a.x, a.y);
      hand.move(100, { id: 1, from: a, to: b });
      hand.time += 5000;
      hand.send("down", again.id, 50, 50, again.alone);
      expect(hand.of("up")).toHaveLength(1);
      expect(speed(hand)).toEqual({ x: 0, y: 0 });
      hand.move(100, { id: again.id, from: { x: 50, y: 50 }, to: a });
      expect(hand.of("drag").at(-1)!.fingers).toHaveLength(1);
    }
  });

  it("neither taps nor glides after a cancel", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.send("cancel", 1, 0, 0);
    expect(hand.kinds).toEqual(["down", "up"]);
    hand.send("down", 1, a.x, a.y);
    hand.move(100, { id: 1, from: a, to: b });
    hand.send("cancel", 1, 0, 0);
    expect(hand.of("up").at(-1)).toEqual({ kind: "up", at: b, speed: { x: 0, y: 0 } });
  });

  it("goes on with the other finger when one of two is cancelled", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.send("down", 2, b.x, b.y);
    hand.move(50, { id: 2, from: b, to: { x: 350, y: 400 } });
    hand.send("cancel", 2, 0, 0);
    expect(hand.of("grab").at(-1)!.fingers).toEqual([a]);
  });

  it("lets go of everything when the page is hidden", () => {
    const hand = setup();
    hand.send("down", 1, a.x, a.y);
    hand.send("down", 2, b.x, b.y);
    hand.send("down", 3, 200, 200);
    hand.gestures.lose(hand.time);
    expect(hand.gestures.busy).toBe(false);
    expect(hand.all.at(-1)).toMatchObject({ kind: "up", speed: { x: 0, y: 0 } });
  });

  it("ignores fingers it has never seen come down", () => {
    const hand = setup();
    hand.send("move", 7, 1, 1);
    hand.send("up", 7, 1, 1);
    hand.send("cancel", 7, 1, 1);
    hand.gestures.tick(5000);
    expect(hand.all).toEqual([]);
  });

  it("always reports down and up in pairs, whatever the fingers do", () => {
    let seed = 7;
    const dice = (sides: number) => (seed = (seed * 16807) % 2147483647) % sides;
    const hand = setup();
    for (let i = 0; i < 5000; i++) {
      hand.time += dice(120);
      hand.send((["down", "move", "move", "up", "cancel"] as const)[dice(5)]!, dice(4), dice(402), dice(874), dice(20) === 0);
      hand.gestures.tick(hand.time);
    }
    hand.gestures.lose(hand.time);
    const open: number[] = [];
    let touched = 0;
    for (const { kind } of hand.all) {
      if (kind === "down") touched++;
      if (kind === "up") touched--;
      open.push(touched);
      if (kind !== "up" && kind !== "tap") expect(touched).toBe(1);
    }
    expect(Math.max(...open)).toBe(1);
    expect(open.at(-1)).toBe(0);
  });
});
