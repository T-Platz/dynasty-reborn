// The bench itself: it reports the usual mistakes, and its fingers arrive in the page as from a browser. It opens its
// phones with openPhone, not with `open`, so that the runner does not count the mistakes made on purpose. Its page is
// its own, and nothing of the game runs in it.
import assert from "node:assert/strict";
import { openPhone } from "../scripts/phone.mjs";

const QUICK = 100;   // milliseconds for a drag or pinch, to keep the check short
const PAGE = `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,">
<style>
  body { margin: 0; height: 100vh; touch-action: none; -webkit-user-select: none }
  div, button { position: absolute; left: 0; width: 150px; height: 50px; touch-action: none }
  #insets { visibility: hidden; padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom) }
</style>
<div id="insets"></div>
<div id="giver" style="top: 100px">gives its finger to taker</div>
<div id="taker" style="top: 0">taker</div>
<div id="keeper" style="top: 200px">keeps its finger</div>
<div id="releaser" style="top: 300px">lets its finger go</div>
<div id="gone" style="top: 600px">goes away at the lift</div>
<button id="off" style="top: 700px" disabled>disabled</button>
<div id="broken" style="top: 750px">throws</div>
<script>
  window.seen = [];   // what the page gets
  for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "gotpointercapture", "lostpointercapture", "click"]) {
    addEventListener(type, event => {
      const { target, pointerId: id, pointerType, isPrimary, button, buttons, clientX: x, clientY: y, movementX, movementY } = event;
      seen.push({ type, on: target.id || target.localName, id, pointerType, isPrimary, button, buttons, x, y, movementX, movementY,
        has: target.hasPointerCapture(id), time: event.timeStamp, now: performance.now() });
    }, true);
  }
  giver.addEventListener("pointerdown", event => taker.setPointerCapture(event.pointerId));
  releaser.addEventListener("pointerdown", event => releaser.releasePointerCapture(event.pointerId));
  gone.addEventListener("pointerup", () => gone.style.display = "none");
  broken.addEventListener("pointerdown", () => { throw new Error("bench: thrown by a finger"); });

  window.slow = 0;   // milliseconds that every picture takes, as on a slow page
  (function picture() {
    const end = performance.now() + slow;
    while (performance.now() < end);
    requestAnimationFrame(picture);
  })();
</script>`;

export default async function () {
  await Promise.all([reportsMistakes(), hasFingers()]);
}

async function withPhone(use) {
  const phone = await openPhone({ html: PAGE });
  try {
    await use(phone);
  } catch (error) {
    // What the phone saw often says why.
    throw new Error([error.message, ...await phone.close()].join("\n"));
  }
  return phone.close();
}

/** Exactly one problem for each pattern. Each engine words the lines a little differently. */
function assertProblems(problems, patterns) {
  const report = `expected ${patterns.join(" ")}\nbut got:\n${problems.join("\n")}`;
  assert.equal(problems.length, patterns.length, report);
  for (const pattern of patterns) assert.equal(problems.filter(line => pattern.test(line)).length, 1, report);
}

async function reportsMistakes() {
  let cancelled;
  const problems = await withPhone(async ({ page }) => {
    // A request that the page gives up while it is on its way.
    let arrived;
    const request = new Promise(done => arrived = done);
    await page.route(url => url.pathname.endsWith("/given-up"), arrived);
    await page.evaluate(() => {
      window.stopper = new AbortController();
      fetch("given-up", { signal: window.stopper.signal }).catch(() => {});
    });
    const route = await request;
    const failed = page.waitForEvent("requestfailed", { timeout: 5000 });
    await page.evaluate(() => window.stopper.abort());
    cancelled = (await failed).failure()?.errorText;
    await route.abort().catch(() => {});

    await page.evaluate(async () => {
      console.error("bench: console.error");
      setTimeout(() => { throw new Error("bench: uncaught"); });
      Promise.reject(new Error("bench: rejected"));
      await fetch("bench-missing.png");
      await fetch("https://bench.invalid/file").catch(() => {});
    });
    await page.waitForTimeout(500);
  });
  console.log(`bench: given up is "${cancelled}", reported: ${JSON.stringify(problems)}`);
  assertProblems(problems, [
    /bench: console\.error$/,
    /bench: uncaught$/,
    /bench: rejected$/,
    /\/dynasty-reborn\/bench-missing\.png/,
    /^request to another server: https:\/\/bench\.invalid\/file$/,
  ]);
}

async function hasFingers() {
  const problems = await withPhone(async phone => {
    const { page } = phone;
    const insets = await page.$eval("#insets", element => [getComputedStyle(element).paddingTop, getComputedStyle(element).paddingBottom]);
    assert.deepEqual(insets, phone.safeAreas ? ["62px", "34px"] : ["0px", "0px"], "safe areas");

    async function during(gesture) {
      await page.evaluate(() => window.seen.length = 0);
      await gesture();
      await page.waitForTimeout(50);
      const seen = await page.evaluate(() => window.seen);
      const of = type => seen.filter(event => event.type === type);
      // Which element got what, in order. Several of the same in a row count once.
      const story = seen.map(event => `${event.type} ${event.on}`).filter((line, i, all) => line !== all[i - 1]);
      return { story, downs: of("pointerdown"), moves: of("pointermove"), ups: of("pointerup"), clicks: of("click") };
    }
    const places = events => events.map(({ x, y }) => [Math.round(x), Math.round(y)]).sort(([a], [b]) => a - b);
    /** What a finger gives that stays with one element from start to end. */
    const whole = (on, ...then) => [`pointerdown ${on}`, `gotpointercapture ${on}`, ...then, `pointerup ${on}`, `lostpointercapture ${on}`];
    const at = (x, y) => ({ x, y });

    // Everything that expects a click comes before the drags: see "no fling" in phone.mjs.
    const tap = await during(() => phone.tap(at(250, 200)));
    assert.deepEqual(tap.story, [...whole("body"), "click body"], "tap");
    assert.deepEqual([places(tap.downs), places(tap.ups), places(tap.clicks)], [[[250, 200]], [[250, 200]], [[250, 200]]], "tap");
    const [down] = tap.downs, [up] = tap.ups;
    assert.deepEqual([down.pointerType, down.isPrimary, down.button, down.buttons, up.button, up.buttons], ["touch", true, 0, 1, 0, 0], "tap");
    assert.ok(Math.abs(down.time - down.now) < 500, `tap: timeStamp ${down.time} is not on the clock of the page, ${down.now}`);

    const hold = await during(() => phone.hold(at(250, 200), 600));
    assert.deepEqual([hold.downs.length, hold.ups.length], [1, 1], "hold");
    const held = hold.ups[0].now - hold.downs[0].now;
    assert.ok(held >= 590, `hold: only ${held} ms`);   // timers and clocks may differ by a few milliseconds

    const givenTap = await during(() => phone.tap(at(75, 125)));
    assert.deepEqual(givenTap.story, ["pointerdown giver", "gotpointercapture taker", "pointerup taker",
      "lostpointercapture taker", "click giver"], "tap with capture by another element");

    const gone = await during(() => phone.tap(at(75, 625)));
    assert.deepEqual(gone.story, [...whole("gone"), "click body"], "the click goes to what is there after the lift");
    const off = await during(() => phone.tap(at(75, 725)));
    assert.deepEqual(off.story, whole("off"), "a disabled button gets no click");

    const tremble = await during(() => phone.drag(at(250, 200), at(258, 200), QUICK));
    assert.deepEqual(places(tremble.clicks), [[250, 200]], "a finger that trembles still taps, where it came down");

    // The pause of a double tap has to stay short, also when the page is slow.
    await page.evaluate(() => window.slow = 350);
    const twice = await during(() => phone.doubleTapDrag(at(250, 500), at(250, 600), QUICK));
    await page.evaluate(() => window.slow = 0);
    assert.deepEqual([places(twice.downs), places(twice.ups)], [[[250, 500], [250, 500]], [[250, 500], [250, 600]]], "doubleTapDrag");
    assert.equal(twice.clicks.length, 1, "doubleTapDrag: only the tap clicks");
    const pause = twice.downs[1].time - twice.ups[0].time;
    assert.ok(pause > 40 && pause < 300, `doubleTapDrag: a pause of ${pause} ms`);

    const short = await during(() => phone.drag(at(250, 200), at(275, 200), QUICK));
    assert.equal(short.clicks.length, 0, "a short drag does not click");

    const out = await during(() => phone.drag(at(75, 225), at(250, 450), QUICK));
    assert.deepEqual(out.story, whole("keeper", "pointermove keeper"), "a drag that leaves its element");
    assert.deepEqual([places(out.downs), places(out.ups)], [[[75, 225]], [[250, 450]]], "drag");
    assert.ok(out.moves.length > 1 && out.moves.every(move => move.button === -1 && move.buttons === 1 && move.has), "drag: moves");
    const sum = key => out.moves.reduce((total, move) => total + move[key], 0);
    assert.deepEqual([sum("movementX"), sum("movementY")], [175, 225], "drag: movement");

    const given = await during(() => phone.drag(at(75, 125), at(250, 450), QUICK));
    assert.deepEqual(given.story, ["pointerdown giver", "gotpointercapture taker", "pointermove taker", "pointerup taker",
      "lostpointercapture taker"], "capture by another element");
    assert.ok(given.moves.every(move => move.has), "capture by another element: hasPointerCapture");

    const free = await during(() => phone.drag(at(75, 325), at(250, 325), QUICK));
    assert.deepEqual(free.story, ["pointerdown releaser", "pointermove releaser", "pointermove body", "pointerup body"], "released");

    const pinch = await during(() => phone.pinch(at(200, 450), 100, 200, QUICK));
    assert.deepEqual([places(pinch.downs), places(pinch.ups)], [[[150, 450], [250, 450]], [[100, 450], [300, 450]]], "pinch");
    assert.equal(new Set(pinch.downs.map(event => event.id)).size, 2, "pinch: two fingers");
    assert.deepEqual(pinch.downs.map(event => event.isPrimary), [true, false], "pinch: one finger is the first");
    const still = await during(() => phone.pinch(at(200, 450), 100, 100, QUICK));
    assert.equal(still.clicks.length, 0, "two fingers do not click");

    await phone.tap(at(75, 775));
  });
  assertProblems(problems, [/bench: thrown by a finger$/]);
}
