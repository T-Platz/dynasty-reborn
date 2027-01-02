// Gestures with real touch on the demo of the camera. All positions are read through the page, so any engine will do.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";

export default async function (open) {
  await Promise.all([looks(open), moves(open)]);
}

/** Waits until the page has seen `count` of these gestures and the map is still. */
async function settled(page, kind, count) {
  await page.waitForFunction(([kind, count]) => demo.count[kind] >= count && !demo.camera.moving, [kind, count]);
}

async function start(open, mode) {
  const phone = await open({ mode, path: "demos/camera.html?quick" });
  await phone.page.waitForFunction(() => window.demo?.drawn > 0);
  // While the page is still busy with its start, a tap can arrive so late that it looks like a hold.
  await phone.page.evaluate(async () => {
    for (let calm = 0, last = performance.now(); calm < 5;) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      calm = now - last < 50 ? calm + 1 : 0;
      last = now;
    }
  });
  // At the moment a finger leaves, before the map can glide: how far is each mark from its finger?
  // Marks lie where the fingers took hold of the ground, and Three.js says where it draws them.
  await phone.page.evaluate(() => {
    window.off = [];
    const fingers = new Map();
    for (const kind of ["pointerdown", "pointermove"]) {
      window.addEventListener(kind, ({ pointerId, clientX, clientY }) => fingers.set(pointerId, { x: clientX, y: clientY }), true);
    }
    window.addEventListener("pointerup", () => {
      if (!fingers.size) return;
      window.off = [...fingers.values()].map((finger, i) => {
        const mark = demo.drawnAt(demo.marks[i].position);
        return demo.marks[i].visible ? Math.hypot(mark.x - finger.x, mark.y - finger.y) : Infinity;
      });
      fingers.clear();
    }, true);
  });
  const offs = async fingers => {
    const off = await phone.page.evaluate(() => window.off);
    assert.equal(off.length, fingers);
    for (const points of off) assert.ok(points <= 2, `the spot is ${points.toFixed(1)} points beside the finger`);
  };
  const across = () => phone.page.evaluate(() => demo.camera.tilesAcross);
  return { ...phone, offs, across };
}

async function looks(open) {
  const { page, tap, drag, pinch, doubleTapDrag, offs, across } = await start(open, "app");
  await drag({ x: 330, y: 620 }, { x: 70, y: 350 });
  await settled(page, "up", 1);
  await offs(1);

  // Back to the middle, because the edge of the island holds the map back.
  await page.evaluate(() => demo.camera.moveTo({ x: 0, z: 0 }));
  await settled(page, "up", 1);
  let before = await across();
  await pinch({ x: 200, y: 420 }, 260, 120);
  await settled(page, "up", 2);
  await offs(2);
  assert.ok(Math.abs((await across()) / before - 260 / 120) < 0.1, "a pinch zooms as much as the fingers move");

  // The first tap counts at once, then the same thumb zooms.
  before = await across();
  await doubleTapDrag({ x: 250, y: 400 }, { x: 250, y: 530 });
  await settled(page, "up", 4);
  assert.deepEqual(await page.evaluate(() => [demo.count.tap, demo.count.zoom > 0]), [1, true]);
  assert.ok((await across()) < before * 0.6, "the thumb moved down, so the map is closer");

  // Far beyond both limits of the zoom.
  await pinch({ x: 200, y: 420 }, 40, 380, 200);
  await settled(page, "up", 5);
  assert.equal(await across(), 4);
  await pinch({ x: 200, y: 420 }, 380, 40, 200);
  await settled(page, "up", 6);
  assert.ok(Math.abs((await across()) - 14) < 1e-9);
  assert.equal(await page.evaluate(() => demo.count.tap), 1, "no pinch is a tap");

  // A picture is only drawn when something changes.
  const drawn = await page.evaluate(() => new Promise(done => setTimeout(() => done(demo.drawn), 50)));
  await sleep(200);
  assert.equal(await page.evaluate(() => demo.drawn), drawn);
  await tap({ x: 200, y: 420 });
  await settled(page, "tap", 2);
}

async function moves(open) {
  const { page, tap, hold, drag } = await start(open, "safari");
  // A tap names the tile below the finger, and a second one right after it is a tap as well.
  const hill = await page.evaluate(() => {
    const seen = demo.tiles.filter(({ step }) => step === 2).map(({ hex, x, z, height }) =>
      ({ key: `${hex.q},${hex.r}`, ...demo.camera.screenOf({ x, z, y: height }) }));
    return seen.find(({ x, y }) => x > 60 && x < 340 && y > 200 && y < 580);
  });
  await tap(hill);
  await tap(hill);
  await settled(page, "tap", 2);
  assert.equal(await page.evaluate(() => demo.tapped), hill.key);

  await hold({ x: 200, y: 300 }, 500);
  await settled(page, "hold", 1);
  assert.equal(await page.evaluate(() => demo.count.tap), 2, "a hold is no tap");

  // However often the map is thrown to one side, land stays in sight.
  for (let i = 0; i < 3; i++) await drag({ x: 380, y: 560 }, { x: 40, y: 250 }, 120);
  await settled(page, "up", 6);
  const seen = await page.evaluate(() => demo.tiles.filter(tile => {
    const { x, y } = demo.camera.screenOf(tile);
    return x > 0 && x < innerWidth && y > 0 && y < innerHeight;
  }).length);
  assert.ok(seen > 5, `${seen} tiles in sight`);

  // A tile on the coast, above the open sheet.
  await page.evaluate(() => {
    document.querySelector("#open").click();
    document.querySelector("#fly").click();
  });
  await page.waitForFunction(() => !demo.camera.moving);
  const coast = await page.evaluate(() => demo.camera.screenOf(demo.coast));
  assert.ok(coast.x > 30 && coast.x < 372 && coast.y > 0 && coast.y < 681 / 2 - 30, `the coast is at ${coast.x}, ${coast.y}`);

  // The page itself has neither scrolled nor zoomed nor selected anything.
  assert.deepEqual(
    await page.evaluate(() => [scrollX, scrollY, visualViewport.scale, String(getSelection())]),
    [0, 0, 1, ""],
  );
}
