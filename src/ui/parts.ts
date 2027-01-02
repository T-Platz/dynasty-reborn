/**
 * The small building blocks of all panels. Each is made once and returns its `element` and `set…` methods.
 * The methods change only texts, classes and widths, never the elements, so they can be called every second.
 */
import { TEXTS } from "../data/texts";
import { formatPrice } from "./format";
import { ICONS, icon, type IconName } from "./icons";

/** A new element with a class and children. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = "", ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
}

/** Changes a text without replacing its node, and only if it differs. */
export function setText(element: Element, text: string): void {
  const node = element.firstChild;
  if (node instanceof Text && !node.nextSibling) {
    if (node.data !== text) node.data = text;
  } else element.textContent = text;
}

export interface ButtonSpec {
  label: string;
  icon?: IconName;
  /** "main" is wine red, for the one thing to do. "plain" is the rest. "tile" stands upright, for a row of choices. */
  look?: "main" | "plain" | "tile";
  onTap(): void;
}

export interface Button {
  element: HTMLButtonElement;
  setLabel(text: string): void;
  /** A second line, for example what the next level brings. "" takes it away. */
  setDetail(text: string): void;
  /**
   * Shows a price, or none with `null`. If there is less gold than that, the button turns pale, and a tap
   * says how much is missing instead of calling `onTap`.
   */
  setPrice(price: number | null, gold?: number): void;
  /** A small number in the corner, for example how many there are. "" takes it away. */
  setBadge(text: string): void;
  /** Marks the one that is chosen. */
  setChosen(chosen: boolean): void;
}

/** How long a button says what is missing. */
const SAY_MS = 2000;

export function createButton({ label, icon: name, look = "plain", onTap }: ButtonSpec): Button {
  const element = h("button", `button ${look}`);
  element.type = "button";
  const title = h("span", "button-label", label);
  const detail = h("span", "button-detail");
  const word = h("span", "button-need", TEXTS.parts.need);
  const amount = h("span");
  const price = h("span", "button-price", word, icon("gold"), amount);
  const badge = h("span", "button-badge");
  const words = h("span", "button-words", title, detail);
  if (name) element.append(icon(name));
  element.append(words, price, badge);
  // A tile is too narrow for the word beside the number. There it takes the place of the name.
  if (look === "tile") words.prepend(word);
  detail.hidden = price.hidden = badge.hidden = word.hidden = true;
  price.setAttribute("aria-live", "polite");

  let missing = 0;
  let cost = 0;
  let saying: ReturnType<typeof setTimeout> | undefined;

  function show(): void {
    const say = saying !== undefined && missing > 0;
    word.hidden = !say;
    element.classList.toggle("saying", say);
    setText(amount, formatPrice(say ? missing : cost));
  }

  function hush(): void {
    clearTimeout(saying);
    saying = undefined;
    show();
  }

  element.addEventListener("click", () => {
    if (missing <= 0) return onTap();
    hush();
    saying = setTimeout(hush, SAY_MS);
    show();
  });

  function toggle(part: HTMLElement, text: string): void {
    setText(part, text);
    part.hidden = text === "";
  }

  return {
    element,
    setLabel: text => setText(title, text),
    setDetail: text => toggle(detail, text),
    setPrice(value, gold = 0) {
      price.hidden = value === null;
      cost = value ?? 0;
      missing = value === null ? 0 : value - gold;
      element.classList.toggle("short", missing > 0);
      if (missing <= 0) hush();
      else show();
    },
    setBadge: text => toggle(badge, text),
    setChosen(chosen) {
      element.classList.toggle("chosen", chosen);
      element.setAttribute("aria-pressed", String(chosen));
    },
  };
}

export interface Switch {
  element: HTMLButtonElement;
  set(on: boolean): void;
  setDetail(text: string): void;
}

/** A row with a wooden slider. A tap turns it and reports the new state. */
export function createSwitch({ label, onChange }: { label: string; onChange(on: boolean): void }): Switch {
  const detail = h("span", "button-detail");
  const words = h("span", "button-words", h("span", "button-label", label), detail);
  const element = h("button", "switch", words, h("span", "switch-track", h("span", "switch-knob")));
  element.type = "button";
  element.setAttribute("role", "switch");
  detail.hidden = true;
  const set = (on: boolean) => element.setAttribute("aria-checked", String(on));
  set(false);
  element.addEventListener("click", () => {
    const on = element.getAttribute("aria-checked") !== "true";
    set(on);
    onChange(on);
  });
  return {
    element,
    set,
    setDetail(text) {
      setText(detail, text);
      detail.hidden = text === "";
    },
  };
}

export interface Bar {
  element: HTMLDivElement;
  /** `share` and `mark` go from 0 to 1. The mark is a notch, for example at what is needed. */
  set(share: number, mark?: number): void;
  /** The number at the right end of the label line. */
  setValue(text: string): void;
}

export function createBar({ label, tone = "straw" }: { label: string; tone?: "straw" | "leaf" | "wine" }): Bar {
  const value = h("span", "number");
  const fill = h("span", "bar-fill");
  const notch = h("span", "bar-mark");
  const track = h("div", "bar-track", fill, notch);
  const element = h("div", `bar ${tone}`, h("div", "line", h("span", "", label), value), track);
  track.setAttribute("role", "meter");
  track.setAttribute("aria-label", label);
  notch.hidden = true;
  const percent = (share: number) => `${Math.min(Math.max(share, 0), 1) * 100}%`;
  return {
    element,
    set(share, mark) {
      fill.style.width = percent(share);
      track.setAttribute("aria-valuenow", share.toFixed(2));
      notch.hidden = mark === undefined;
      if (mark !== undefined) notch.style.left = percent(mark);
    },
    setValue(text) {
      setText(value, text);
      track.setAttribute("aria-valuetext", text);
    },
  };
}

/** One line: what it is on the left, the number on the right. */
export function createFact(label: string): { element: HTMLDivElement; set(value: string): void } {
  const value = h("span", "number");
  return { element: h("div", "line fact", h("span", "", label), value), set: text => setText(value, text) };
}

export interface Notice {
  element: HTMLDivElement;
  /** A sentence with an icon in front of it, or nothing with `null`. */
  set(text: string | null, name?: IconName): void;
}

export function createNotice(): Notice {
  const picture = h("span", "icon");
  const sentence = h("p");
  const element = h("div", "notice", picture, sentence);
  element.hidden = true;
  picture.setAttribute("aria-hidden", "true");
  let shown: IconName | undefined;
  return {
    element,
    set(text, name) {
      element.hidden = text === null;
      setText(sentence, text ?? "");
      picture.hidden = name === undefined;
      if (name && name !== shown) picture.innerHTML = ICONS[name];
      shown = name;
    },
  };
}
