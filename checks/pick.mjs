// From finger to tile with real touch, on demos/pick.html: a hill, the tile behind a hill, after a drag and a pinch,
// and the second mode.
import assert from "node:assert/strict";

export default async function (open) {
  const { page, tap, hold, drag, pinch } = await open({ mode: "safari", path: "demos/pick.html?quick" });
  await page.waitForFunction(() => window.demo?.drawn > 0);
  const still = () => page.waitForFunction(() => !demo.camera.moving);
  // Without glides, which only take time here.
  await page.evaluate(() => { demo.camera.lessMotion = true; });

  /**
   * A tile of this height that is free to tap, and where to tap it: its middle, or `toward` of the way to the
   * neighbor in front, which is a hill. With `among` ("own" or "free" to claim), one of these tiles.
   */
  async function find(height, toward = 0, among = null) {
    const found = await page.evaluate(([height, toward, among]) => {
      const { island, picker, camera } = demo;
      for (const { hex, height: own } of island.tiles.values()) {
        const front = island.tiles.get(`${hex.q},${hex.r + 1}`);
        if (own !== height || (toward && front?.height !== 2)) continue;
        if (among && !demo[among].includes(`${hex.q},${hex.r}`)) continue;
        const from = picker.spotOf(hex);
        const to = picker.spotOf({ q: hex.q, r: hex.r + 1 });
        const at = camera.screenOf({ x: from.x + (to.x - from.x) * toward, y: from.y, z: from.z + (to.z - from.z) * toward });
        if (at.x < 40 || at.x > 360 || at.y < 150 || at.y > 520) continue;
        return { at, key: `${hex.q},${hex.r}`, front: `${hex.q},${hex.r + 1}` };
      }
      return null;
    }, [height, toward, among]);
    assert.ok(found, `no tile of height ${height} is free to tap, toward ${toward}`);
    return found;
  }

  let taps = 0;
  async function tapped(at) {
    await tap(at);
    await page.waitForFunction(count => demo.taps === count, ++taps);
    return page.evaluate(() => demo.tapped);
  }

  const hill = await find(2);
  assert.equal(await tapped(hill.at), hill.key);
  assert.match(await page.textContent("p"), /hill/);

  // Behind a hill: its middle is the low tile, but close to the shared side the finger touches the hill.
  const behind = await find(1, 0.01);
  assert.equal(await tapped(behind.at), behind.key);
  const covered = await find(1, 0.48);
  assert.equal(await tapped(covered.at), covered.front);

  await drag({ x: 250, y: 300 }, { x: 170, y: 380 }, 200);
  await still();
  await pinch({ x: 200, y: 350 }, 140, 210, 200);
  await still();
  for (const height of [1, 2]) {
    const tile = await find(height);
    assert.equal(await tapped(tile.at), tile.key, `after a drag and a pinch, height ${height}`);
  }

  await hold((await find(1)).at, 420);
  assert.match(await page.textContent("p"), /Held for/);

  // The second mode takes the taps over, and gives them back.
  const free = await find(1, 0, "free");
  const own = await find(1, 0, "own");
  await page.click("#claim");
  await tapped(free.at);
  assert.ok(await page.isEnabled("#confirm"), "the claim mode got the tap");
  await tapped(own.at);
  assert.match(await page.textContent("p"), /Cannot be claimed/);
  await page.click("#done");
  assert.ok(await page.isHidden("#confirm"));
  await tapped(own.at);
  assert.match(await page.textContent("p"), /Your land$/, "the first mode got the tap");
}
