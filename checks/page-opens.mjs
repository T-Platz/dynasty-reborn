// The built game starts in both modes of the bench, without any problem, and draws something.
import assert from "node:assert/strict";

// Only the canvas is looked at, so that text and buttons cannot pass for a drawing. Where the canvas shows nothing,
// the page behind it does, in EMPTY.
const EMPTY = "#ff00ff";
const ONLY_CANVAS = `body * { visibility: hidden !important } canvas { visibility: visible !important }
  html, body { background: ${EMPTY} !important }`;

export default async function (open) {
  await Promise.all(["app", "safari"].map(async mode => {
    const { page } = await open({ mode });
    await page.waitForSelector("canvas");
    await page.waitForLoadState("networkidle");

    let found;
    const until = Date.now() + 15_000;
    do {
      await page.waitForTimeout(500);
      const picture = await page.screenshot({ scale: "css", style: ONLY_CANVAS });
      found = await page.evaluate(look, { data: picture.toString("base64"), empty: EMPTY });
    } while (!found.drawn && Date.now() < until);
    console.log(`page-opens ${mode}: ${found.line}`);
    assert.ok(found.drawn, `${mode}: the canvas shows no drawing: ${found.line}`);
  }));
}

// Runs in the page. A drawing has at least two colors that each fill a part of it, and none fills nearly all of it.
// The line names these colors and shows where they are: 6 x 8 letters, row by row from the top, A the most common.
async function look({ data, empty }) {
  const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const width = 60, height = 120;
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = false;   // single points of the picture, no mixtures of them
  context.drawImage(picture, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;

  // Similar colors count as one.
  const groups = new Map(), at = [];
  for (let i = 0; i < pixels.length; i += 4) {
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]], key = rgb.map(value => value >> 5).join();
    const group = groups.get(key) ?? { count: 0, sum: [0, 0, 0] };
    groups.set(key, group);
    group.count++;
    rgb.forEach((value, channel) => group.sum[channel] += value);
    at.push(group);
  }
  const main = [...groups.values()].filter(group => group.count >= at.length / 100).sort((a, b) => b.count - a.count);
  for (const group of main) {
    group.color = "#" + group.sum.map(sum => Math.round(sum / group.count).toString(16).padStart(2, "0")).join("");
    group.share = group.count / at.length;
  }

  const letter = group => main.includes(group) ? String.fromCharCode(65 + main.indexOf(group)) : ".";
  const rows = Array.from({ length: 8 }, (_, row) => Array.from({ length: 6 }, (_, column) =>
    letter(at[Math.floor((row + 0.5) * height / 8) * width + Math.floor((column + 0.5) * width / 6)])).join(""));
  const colors = main.map(group => `${letter(group)} ${group.color} ${Math.round(group.share * 100)}%`).join(", ");
  const bare = main.find(group => group.color === empty)?.share ?? 0;
  return {
    drawn: main.length >= 2 && main[0].share <= 0.97 && bare < 0.5,
    line: `${colors} | ${rows.join(" ")}`,
  };
}
