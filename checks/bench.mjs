// The bench itself: it reports the usual mistakes, and its fingers arrive in the page. It opens its phones with
// openPhone, not with `open`, so that the runner does not count the mistakes made on purpose. Always the local build.
// It swaps the game for an empty page, which is quick and does nothing of its own.
import assert from "node:assert/strict";
import { openPhone } from "../scripts/phone.mjs";

const EMPTY_PAGE = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="data:,"><body style="margin:0;height:100vh;touch-action:none;-webkit-user-select:none">`;

export default async function () {
  await Promise.all([reportsMistakes(), hasFingers()]);
}

async function withPhone(use) {
  const phone = await openPhone();
  try {
    const { page } = phone;
    await page.route(url => url.search === "?empty", route => route.fulfill({ contentType: "text/html", body: EMPTY_PAGE }));
    await page.goto(new URL("?empty", page.url()).href);
    await use(phone);
  } catch (error) {
    // What the phone saw often says why.
    throw new Error([error.message, ...await phone.close()].join("\n"));
  }
  return phone.close();
}

async function reportsMistakes() {
  let cancelled;
  const problems = await withPhone(async ({ page }) => {
    // A request that the page gives up while it is on its way.
    let arrived;
    const request = new Promise(done => arrived = done);
    await page.route(url => url.search === "?given-up", arrived);
    await page.evaluate(() => {
      window.stopper = new AbortController();
      fetch("index.html?given-up", { signal: window.stopper.signal }).catch(() => {});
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

  // Each engine words the lines a little differently.
  const expected = [
    /bench: console\.error$/,
    /bench: uncaught$/,
    /bench: rejected$/,
    /\/dynasty-reborn\/bench-missing\.png/,
    /^request to another server: https:\/\/bench\.invalid\/file$/,
  ];
  const report = `expected ${expected.join(" ")}\nbut got:\n${problems.join("\n")}`;
  assert.equal(problems.length, expected.length, report);
  for (const pattern of expected) assert.equal(problems.filter(line => pattern.test(line)).length, 1, report);
}

async function hasFingers() {
  const problems = await withPhone(async phone => {
    const { page } = phone;
    // The page writes down what it gets.
    await page.evaluate(() => {
      window.seen = [];
      for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "click"]) {
        document.body.addEventListener(type, event => {
          if (type === "pointerdown") document.body.setPointerCapture(event.pointerId);   // as a game does
          window.seen.push({ type, id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() });
        });
      }
    });

    async function during(gesture) {
      await page.evaluate(() => window.seen.length = 0);
      await gesture();
      await page.waitForTimeout(100);
      const seen = await page.evaluate(() => window.seen);
      const of = type => seen.filter(event => event.type === type);
      return { downs: of("pointerdown"), moves: of("pointermove"), ups: of("pointerup"), clicks: of("click"), cancels: of("pointercancel") };
    }
    const places = events => events.map(({ x, y }) => [Math.round(x), Math.round(y)]).sort(([a], [b]) => a - b);

    const tap = await during(() => phone.tap({ x: 100, y: 200 }));
    assert.deepEqual([places(tap.downs), places(tap.ups), places(tap.clicks)], [[[100, 200]], [[100, 200]], [[100, 200]]], "tap");

    const hold = await during(() => phone.hold({ x: 100, y: 200 }, 600));
    assert.deepEqual([hold.downs.length, hold.ups.length, hold.cancels.length], [1, 1, 0], "hold");
    const held = hold.ups[0].time - hold.downs[0].time;
    assert.ok(held >= 590, `hold: only ${held} ms`);   // timers and clocks may differ by a few milliseconds

    const drag = await during(() => phone.drag({ x: 100, y: 300 }, { x: 250, y: 400 }));
    assert.deepEqual([places(drag.downs), places(drag.ups)], [[[100, 300]], [[250, 400]]], "drag");
    assert.ok(drag.moves.length > 1, "drag: no way between start and end");
    assert.deepEqual([drag.clicks.length, drag.cancels.length], [0, 0], "drag");

    const pinch = await during(() => phone.pinch({ x: 200, y: 400 }, 100, 200));
    assert.deepEqual([places(pinch.downs), places(pinch.ups)], [[[150, 400], [250, 400]], [[100, 400], [300, 400]]], "pinch");
    assert.equal(new Set(pinch.downs.map(event => event.id)).size, 2, "pinch: two fingers");
    assert.deepEqual([pinch.clicks.length, pinch.cancels.length], [0, 0], "pinch");

    const twice = await during(() => phone.doubleTapDrag({ x: 100, y: 500 }, { x: 100, y: 600 }));
    assert.deepEqual([places(twice.downs), places(twice.ups)], [[[100, 500], [100, 500]], [[100, 500], [100, 600]]], "doubleTapDrag");
    assert.equal(twice.clicks.length, 1, "doubleTapDrag: only the tap clicks");
  });
  assert.deepEqual(problems, [], "fingers");
}
