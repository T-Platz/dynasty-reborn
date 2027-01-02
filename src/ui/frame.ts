/**
 * The frame of the screen: numbers to read at the top, four buttons for the thumb at the bottom, the sheet.
 * The map lies behind it and gets every touch that hits none of these.
 *
 *   const frame = createFrame(document.body, {
 *     build: …, land: …, menu: …,
 *     town: () => frame.sheet.open(townPanel(game)),     // how a panel is written: see sheet.ts
 *   });
 *   frame.setCalm(game.settings.lessMotion);
 *   const show = () => {
 *     frame.update(game.run.gold, game.overview);
 *     frame.sheet.update();
 *   };
 *   game.on("second", show);
 *   game.on("town", show);                                // after an action, so that it shows at once
 *   game.on("land", show);
 *
 * `frame.tray` is the place just above the buttons for what must leave the map free, such as the bar of a mode
 * or a card: `frame.tray.replaceChildren(h("div", "board", …))`, and `replaceChildren()` takes it away again.
 *
 * `frame.popup` is for the small menu of a long press, above the button that is held:
 *
 *   button.element.dataset.hold = "";                    // the sheet keeps still under a sliding finger
 *   const remove = frame.popup(menu, button.element);    // when the press has lasted long enough
 *   remove();                                            // also in the panel's `closed()`
 *
 * The menu looks like the rest of the UI and a tap on it does not close the sheet. The finger that holds the
 * button stays with the button: find the choice under it with `document.elementFromPoint`.
 */
import { TEXTS } from "../data/texts";
import type { Overview } from "../economy/types";
import { formatNumber, formatRate } from "./format";
import { icon, type IconName } from "./icons";
import { h, setText } from "./parts";
import { createSheet, type Sheet } from "./sheet";
import "./style.css";

const BUTTONS = { build: "build", land: "land", town: "town", menu: "menu" } as const satisfies Record<string, IconName>;

export type FrameButton = keyof typeof BUTTONS;

export interface Frame {
  sheet: Sheet;
  tray: HTMLElement;
  /** Shows the numbers at the top. */
  update(gold: number, overview: Overview): void;
  /** Shows `menu` above `anchor`, over everything. Returns what takes it away again. */
  popup(menu: HTMLElement, anchor: Element): () => void;
  /** Marks the button of the mode that is on, or none. */
  mark(button: FrameButton | null): void;
  /** Less motion: nothing slides or shakes. The phone's own setting does the same. */
  setCalm(calm: boolean): void;
}

export function createFrame(parent: HTMLElement, taps: Record<FrameButton, () => void>): Frame {
  const gold = h("span", "top-number");
  const gain = h("span", "top-gain");
  const residents = h("span", "top-number");
  const bread = h("span", "top-number");
  const fill = h("span", "bar-fill");

  function item(name: IconName, said: string, ...lines: HTMLElement[]): HTMLElement {
    const element = h("div", "top-item", icon(name), h("div", "", ...lines));
    element.setAttribute("role", "group");
    element.setAttribute("aria-label", said);
    return element;
  }
  const top = h("header", "top board",
    item("gold", TEXTS.frame.gold, gold, gain),
    item("residents", TEXTS.frame.residents, residents, h("span", "top-word", TEXTS.frame.residents)),
    item("bread", TEXTS.frame.bread, bread, h("div", "bar-track", fill)),
  );

  const buttons = Object.entries(BUTTONS).map(([key, name]) => {
    const element = h("button", "dock-button", icon(name), h("span", "", TEXTS.frame[key as FrameButton]));
    element.type = "button";
    element.addEventListener("click", taps[key as FrameButton]);
    return [key, element] as const;
  });
  const dock = h("nav", "dock", ...buttons.map(([, element]) => element));
  const tray = h("div", "tray");

  const ui = h("div", "ui", top, h("div", "bottom", tray, dock));
  parent.append(ui);
  const sheet = createSheet(ui);
  // Without a listener for touches, Safari never shows a button as pressed.
  document.addEventListener("touchstart", () => {}, { passive: true });

  return {
    sheet,
    tray,
    update(amount, overview) {
      const { stock, limit } = overview.goods.bread;
      setText(gold, formatNumber(amount));
      setText(gain, `+${formatRate(overview.goldPerMinute)}${TEXTS.frame.perMinute}`);
      setText(residents, formatNumber(overview.residents.all));
      setText(bread, formatNumber(stock));
      fill.style.width = `${limit > 0 ? Math.min(stock / limit, 1) * 100 : 0}%`;
    },
    popup(menu, anchor) {
      menu.classList.add("popup", "board");
      ui.append(menu);
      const own = ui.getBoundingClientRect();
      const at = anchor.getBoundingClientRect();
      const left = at.left + at.width / 2 - menu.offsetWidth / 2;
      menu.style.left = `${Math.max(10, Math.min(left, own.width - menu.offsetWidth - 10))}px`;
      menu.style.bottom = `${own.bottom - at.top + 8}px`;
      return () => menu.remove();
    },
    mark(button) {
      for (const [key, element] of buttons) element.setAttribute("aria-current", String(key === button));
    },
    setCalm: calm => void ui.classList.toggle("calm", calm),
  };
}
