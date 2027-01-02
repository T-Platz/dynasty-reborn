import { BUILDINGS, type BuildingType } from "../src/data/buildings";
import { TEXTS } from "../src/data/texts";
import type { Overview } from "../src/economy/types";
import { tilesWithin, toGround } from "../src/grid/hex";
import { createFrame, type FrameButton } from "../src/ui/frame";
import { formatPercent } from "../src/ui/format";
import { createBar, createButton, createFact, createNotice, createSwitch, h } from "../src/ui/parts";
import type { Panel } from "../src/ui/sheet";

const query = new URLSearchParams(location.search);
paintMap(document.querySelector("canvas")!);

let gold = query.has("big") ? 888.8e18 : 1234;
const overview: Overview = {
  goldPerMinute: query.has("big") ? 888.8e15 : 320,
  goods: {
    wheat: { stock: 140, limit: 450, made: 96, used: 80 },
    flour: { stock: 12, limit: 450, made: 40, used: 58 },
    bread: { stock: query.has("big") ? 888.8e18 : 310, limit: query.has("big") ? 1.2e21 : 450, made: 58, used: 24 },
  },
  residents: { all: query.has("big") ? 888.8e15 : 48, withMarketplace: 40, breadShare: 0.8 },
  buildings: new Map(),
  bottleneck: { kind: "making", good: "flour" },
};

const taps: Record<FrameButton, () => void> = {
  build: () => showRow(),
  land: () => showMode(),
  town: () => frame.sheet.open(parts()),
  menu: () => frame.sheet.open(building()),
};
const frame = createFrame(document.body, taps);
frame.setCalm(query.has("calm"));

function tick(): void {
  frame.update(gold, overview);
  frame.sheet.update();
}
tick();
setInterval(() => {
  if (query.has("live")) {
    gold = gold * 1.07 + 77;
    overview.goldPerMinute *= 1.05;
    overview.goods.bread.stock = (overview.goods.bread.stock + 37) % 450;
  } else gold += 5;
  tick();
}, 1000);

/** What the building panel may look like. */
function building(): Panel {
  const level = createFact("Level");
  const makes = createFact("Makes bread");
  const busy = createBar({ label: "Busy", tone: "leaf" });
  const why = createNotice();
  const upgrade = createButton({ label: "Upgrade", icon: "upgrade", look: "main", onTap: () => { gold -= 900; tick(); } });
  upgrade.setDetail("4.8 more bread a minute");
  upgrade.element.dataset.hold = "";
  const move = createButton({ label: "Move", icon: "move", onTap: () => {} });
  const remove = createButton({ label: "Remove", icon: "remove", onTap: () => {} });
  return {
    title: TEXTS.buildings.bakery,
    icon: "bakery",
    body: h("div", "stack",
      level.element, makes.element, busy.element, why.element, upgrade.element,
      h("div", "pair", move.element, remove.element)),
    update() {
      level.set("12");
      makes.set("58/min");
      busy.set(0.64);
      busy.setValue(formatPercent(0.64));
      why.set("Too little flour arrives. A mill close by would help.", "noGoods");
      upgrade.setPrice(900, gold);
    },
  };
}

/** Every part in every state. */
function parts(): Panel {
  const main = createButton({ label: "Claim this tile", icon: "land", look: "main", onTap: () => {} });
  const plain = createButton({ label: "Show me", onTap: () => {} });
  const dear = createButton({ label: "Upgrade", icon: "upgrade", look: "main", onTap: () => {} });
  dear.setDetail("Level 35 to 36");
  const dearPlain = createButton({ label: "Max", onTap: () => {} });
  const all = createSwitch({ label: "All of this type", onChange: () => {} });
  all.setDetail("3 bakeries for 12.5K");
  const sound = createSwitch({ label: "Sound", onChange: () => {} });
  sound.set(true);
  const made = createBar({ label: "Wheat made", tone: "leaf" });
  const used = createBar({ label: "Wheat used", tone: "wine" });
  const stored = createBar({ label: "Store" });
  const fact = createFact("Residents");
  const notices = ([
    ["storeFull", "The store is full of bread."],
    ["notCollected", "Flour stays in the yard. The storehouse nearby is overloaded."],
    ["noMarketplace", "These houses get no bread."],
  ] as const).map(([name, text]) => {
    const notice = createNotice();
    notice.set(text, name);
    return notice.element;
  });
  const bare = createNotice();
  bare.set("A sentence without an icon.");
  return {
    title: TEXTS.frame.town,
    icon: "town",
    body: h("div", "stack",
      main.element, plain.element, dear.element, dearPlain.element,
      all.element, sound.element,
      made.element, used.element, stored.element, fact.element,
      ...notices, bare.element,
      row()),
    update() {
      main.setPrice(120, gold);
      dear.setPrice(48_200, gold);
      dearPlain.setPrice(3.2e9, gold);
      made.set(0.96, 0.8);
      made.setValue("96/min");
      used.set(0.8);
      used.setValue("80/min");
      stored.set(0.31);
      stored.setValue("140 of 450");
      fact.set("48");
    },
  };
}

/** What the build bar may look like. */
function row(): HTMLElement {
  const types = Object.keys(BUILDINGS) as BuildingType[];
  const tiles = types.map((type, index) => {
    const tile = createButton({ label: TEXTS.buildings[type], icon: type, look: "tile", onTap: () => choose(index) });
    // The mill is far too expensive, so that its tile has the longest number to show.
    tile.setPrice(BUILDINGS[type].price.first * (index === 2 ? 900 : 1), index === 3 ? 10 : 1234);
    if (index < 3) tile.setBadge(String(index * 5 + 1));
    return tile;
  });
  const choose = (chosen: number) => tiles.forEach((tile, index) => tile.setChosen(index === chosen));
  choose(1);
  return h("div", "row", ...tiles.map(tile => tile.element));
}

function showRow(): void {
  frame.tray.replaceChildren(h("div", "board", row()));
  frame.mark("build");
}

function showMode(): void {
  const confirm = createButton({ label: "Claim this tile", icon: "land", look: "main", onTap: () => {} });
  confirm.setPrice(44, gold);
  frame.tray.replaceChildren(h("div", "board stack", h("p", "", "A hill. A mill can stand here."), confirm.element));
  frame.mark("land");
}

function showCard(): void {
  const fact = (label: string, value: string) => {
    const line = createFact(label);
    line.set(value);
    return line.element;
  };
  const done = createButton({ label: "Carry on", look: "main", onTap: () => frame.tray.replaceChildren() });
  frame.tray.replaceChildren(h("div", "board stack",
    h("h2", "", "Welcome back"), fact("Away", "8 h 12 min"), fact("Gold", "12.4K"), done.element));
}

if (query.has("sheet") || query.has("short")) frame.sheet.open(building());
if (query.has("short")) {
  gold = 865;
  tick();
  document.querySelector<HTMLElement>(".button.main")!.click();
}
if (query.has("parts")) {
  frame.sheet.open(parts());
  const body = document.querySelector(".sheet-body")!;
  const at = query.get("parts");
  body.scrollTop = at === "end" ? body.scrollHeight : at === "middle" ? 300 : 0;
}
if (query.has("row")) showRow();
if (query.has("dear")) {
  showRow();
  document.querySelector<HTMLElement>(".button.tile.short")!.click();
}
// After the sheet has slid up, so that the menu finds its button.
if (query.has("popup")) {
  frame.sheet.open(building());
  setTimeout(() => {
    const choices = ["Level 25", "Level 50", "Max"].map((label, index) => {
      const choice = createButton({ label, onTap: () => {} });
      choice.setPrice(900 * (index + 2) ** 3, gold);
      return choice.element;
    });
    frame.popup(h("div", "stack", ...choices), document.querySelector(".button.main")!);
  }, 400);
}
if (query.has("mode")) showMode();
if (query.has("card")) showCard();

/** Colored tiles in the sea, only so that the frame has something behind it. */
function paintMap(canvas: HTMLCanvasElement): void {
  const scale = devicePixelRatio;
  canvas.width = innerWidth * scale;
  canvas.height = innerHeight * scale;
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  context.fillStyle = "#5fb3c9";
  context.fillRect(0, 0, innerWidth, innerHeight);
  const size = 40;
  const colors = ["#8dbb5a", "#97c463", "#82ae50", "#d9b95c", "#5f8f45", "#c9a06a"];
  for (const hex of tilesWithin({ q: 0, r: 0 }, 4)) {
    const { x, z } = toGround(hex, size);
    context.beginPath();
    for (let corner = 0; corner < 6; corner++) {
      const angle = (corner * Math.PI) / 3 + Math.PI / 6;
      context.lineTo(innerWidth / 2 + x + size * 0.96 * Math.cos(angle), innerHeight * 0.42 + z * 0.8 + size * 0.77 * Math.sin(angle));
    }
    context.fillStyle = colors[Math.abs(hex.q * 5 + hex.r * 3) % colors.length]!;
    context.fill();
  }
}
