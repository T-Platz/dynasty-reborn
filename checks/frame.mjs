// What all panels rely on, tried on the demo page of the frame (always the local one).
// Swipes and scrolling need real touches. With pointer events (WebKit on GitHub, or PHONE_TOUCH=events) they are left
// out: such a finger cannot scroll, and the sheet listens to touch events, because only those can hold back an
// iPhone's scrolling (see src/ui/sheet.ts).
import assert from "node:assert/strict";

const realTouch = (process.env.PHONE_BROWSER || "chromium") === "chromium" && process.env.PHONE_TOUCH !== "events";

export default async function (open) {
  await Promise.all([behaves(open), fitsSafariTab(open)]);
}

/** In the smaller screen, the main thing to do in a panel is seen without scrolling. */
async function fitsSafariTab(open) {
  const { page } = await open({ mode: "safari", path: "demos/frame.html?calm&sheet" });
  const button = await page.locator(".sheet .button.main").boundingBox();
  assert.ok(button.y + button.height <= 681, `the button ends at ${button.y + button.height}`);
}

async function behaves(open) {
  // "popup": starts with an open sheet and the menu of a long press above it.
  const phone = await open({ path: "demos/frame.html?calm&popup" });
  const { page } = phone;
  const sheet = page.locator(".sheet.open");
  const isOpen = async () => await sheet.count() === 1;
  const middle = async selector => {
    const box = await page.locator(selector).first().boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const openBy = async name => {
    await phone.tap(await middle(`.dock-button:has-text("${name}")`));
    await sheet.waitFor();
  };
  const map = { x: 200, y: 200 };

  await page.locator(".popup").waitFor();
  await phone.tap(await middle(".popup .button"));
  assert.ok(await isOpen(), "a tap on the menu of a long press keeps the sheet");
  await page.evaluate(() => document.querySelector(".popup").remove());
  await phone.drag(map, { x: 260, y: 300 });
  assert.ok(await isOpen(), "a drag on the map keeps the sheet");
  await phone.tap(map);
  assert.ok(!await isOpen(), "a tap on the map closes the sheet");

  // The top board and the space around the parts.
  const beside = await page.evaluate(() => {
    const top = document.querySelector(".top").getBoundingClientRect();
    const dock = document.querySelector(".dock").getBoundingClientRect();
    return [[top.x + 60, top.y + 20], [5, top.bottom + 5], [200, dock.top - 5]]
      .map(([x, y]) => document.elementFromPoint(x, y).id);
  });
  assert.deepEqual(beside, ["map", "map", "map"], "touches beside the parts reach the map");

  // The numbers change every second. A finger that stays longer still presses the same button.
  await openBy("Menu");
  await page.evaluate(() => {
    const button = document.querySelector(".sheet .button.main");
    button.addEventListener("click", () => window.pressed = button.isConnected);
  });
  await phone.hold(await middle(".sheet .button.main"), 1100);
  await page.waitForFunction(() => window.pressed);
  await phone.tap(map);

  // A tile that says what is missing stays as wide as before, with everything inside.
  await openBy("Town");
  const spills = await page.evaluate(() => {
    const tile = document.querySelector(".sheet .button.tile.short");
    tile.click();
    const outer = tile.getBoundingClientRect();
    return [...tile.querySelectorAll(".button-words, .button-price")]
      .map(part => part.getBoundingClientRect())
      .filter(box => box.left < outer.left || box.right > outer.right).length;
  });
  assert.equal(spills, 0, "a tile that is too expensive spills over its neighbor");

  if (realTouch) await swipes(phone, { isOpen, middle, openBy });
}

async function swipes(phone, { isOpen, middle, openBy }) {
  const { page } = phone;
  const scrollTop = () => page.evaluate(() => document.querySelector(".sheet-body").scrollTop);
  const pull = (from, by, ms) => phone.drag(from, { x: from.x, y: from.y + by }, ms);
  const content = { x: 200, y: 700 };

  await pull(content, -200);
  await page.waitForTimeout(500);
  const scrolled = await scrollTop();
  assert.ok(scrolled > 50 && await isOpen(), "a swipe up scrolls the content");
  await pull(content, 80);
  await page.waitForTimeout(500);
  assert.ok(await scrollTop() < scrolled && await isOpen(), "content that is scrolled down scrolls back, it does not close");
  await pull(await middle(".sheet h2"), 200);
  assert.ok(!await isOpen(), "a pull on the head closes, also when the content is scrolled");
  await openBy("Town");
  await pull(content, 200);
  assert.ok(!await isOpen(), "a swipe down on content at its top closes");

  // A finger made in the page, so that its first steps and its times are exact. Chromium hides the first few points
  // of a real one, an iPhone does not. Each move is [right, down, milliseconds before it]. Tells which were held back.
  const finger = (selector, moves, rest = 0) => page.evaluate(async ([selector, moves, rest]) => {
    const target = document.querySelector(selector);
    const { x, y } = target.getBoundingClientRect();
    const send = (type, right, down) => {
      const touch = new Touch({ identifier: 1, target, clientX: x + 20 + right, clientY: y + 20 + down });
      const touches = type === "touchend" ? [] : [touch];
      return !target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, changedTouches: [touch] }));
    };
    const wait = async ms => ms && new Promise(done => setTimeout(done, ms));
    send("touchstart", 0, 0);
    const held = [];
    for (const [right, down, before] of moves) {
      await wait(before);
      held.push(send("touchmove", right, down));
    }
    await wait(rest);
    send("touchend", ...moves.at(-1).slice(0, 2));
    return held;
  }, [selector, moves, rest]);

  await openBy("Menu");
  assert.deepEqual(await finger(".sheet .button.main", [[0, -40, 16]]), [false], "a swipe up is left to scrolling");
  // The held button: nothing scrolls and nothing closes, wherever it slides.
  assert.deepEqual(await finger(".sheet .button.main", [[0, -90, 400], [0, 150, 16]]), [true, true]);
  assert.ok(await isOpen(), "a held button that slides keeps the sheet");
  await finger(".sheet h2", [[0, 20, 0], [0, 70, 0]], 250);
  assert.ok(await isOpen(), "a flick that rests before it lifts does not close");
  await finger(".sheet h2", [[0, 20, 0], [0, 70, 0]]);
  assert.ok(!await isOpen(), "a quick flick closes");
  await openBy("Menu");
  await finger(".sheet h2", [[0.3, 0, 16], [0.3, -0.3, 16], [0, 200, 16]]);
  assert.ok(!await isOpen(), "a first step aside or up does not decide the whole swipe");
}
