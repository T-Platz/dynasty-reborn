/**
 * The sheet that slides up from the bottom, for all panels. It covers at most the lower half of the screen.
 *
 * A panel is a function that builds its elements once and returns them together with an `update`:
 *
 *   export function millPanel(game: Game, id: number): Panel {
 *     const level = createFact("Level");
 *     const next = createButton({ label: "Upgrade", look: "main", onTap: () => game.act({ do: "upgrade", … }) });
 *     return {
 *       title: TEXTS.buildings.mill, icon: "mill",
 *       body: h("div", "stack", level.element, next.element),
 *       update() { level.set("3"); next.setPrice(price, game.run.gold); },
 *       closed() { view.show("chosen", []); },
 *     };
 *   }
 *
 *   frame.sheet.open(millPanel(game, id));   // opens and fills it: `update` runs once
 *   frame.sheet.update();                    // every second and after every action, see frame.ts
 *   frame.sheet.close();                     // the player can: swipe down, tap the map, or press the X
 *
 * `update` only calls `set…` methods of the parts (parts.ts) and `setText`. It never builds or replaces
 * elements: a button that is being pressed must stay the same under the finger.
 */
import { TEXTS } from "../data/texts";
import { icon, ICONS, type IconName } from "./icons";
import { h, setText } from "./parts";

export interface Panel {
  title: string;
  icon?: IconName;
  body: HTMLElement;
  /** Brings the numbers up to date. */
  update?(): void;
  /** Runs once when the panel goes away, also when another one takes its place. */
  closed?(): void;
}

export interface Sheet {
  /** The open panel. */
  readonly panel: Panel | null;
  open(panel: Panel): void;
  update(): void;
  close(): void;
}

/** A swipe closes the sheet if it went this far down, or was this fast at the end (points per millisecond). */
const FAR = 80;
const FAST = 0.4;
/** A finger that moves this little and lifts this soon has tapped. */
const TAP = { points: 10, ms: 500 };
/** A finger that rests this long on a button holds it. Moving it afterwards is not a swipe. */
const HOLD_MS = 300;

export function createSheet(ui: HTMLElement): Sheet {
  const picture = h("span", "icon");
  const title = h("h2");
  title.id = "sheet-title";
  const cross = h("button", "sheet-close", icon("close"));
  cross.type = "button";
  cross.setAttribute("aria-label", TEXTS.sheet.close);
  const body = h("div", "sheet-body");
  const element = h("section", "sheet", h("div", "sheet-beam"), h("header", "", picture, title, cross), body);
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-labelledby", title.id);
  picture.setAttribute("aria-hidden", "true");
  ui.append(element);

  let panel: Panel | null = null;

  function open(next: Panel): void {
    const last = panel;
    panel = next;
    last?.closed?.();
    setText(title, next.title);
    picture.hidden = !next.icon;
    picture.innerHTML = next.icon ? ICONS[next.icon] : "";
    body.replaceChildren(next.body);
    body.scrollTop = 0;
    next.update?.();
    element.classList.add("open");
  }

  function close(): void {
    const last = panel;
    if (!last) return;
    panel = null;
    element.classList.remove("open");
    last.closed?.();
  }

  cross.addEventListener("click", close);
  swipeToClose(element, body, close);
  onMapTap(ui, close);

  return {
    get panel() { return panel; },
    open,
    update: () => panel?.update?.(),
    close,
  };
}

/**
 * The sheet follows a finger that pulls it down. Touch events, not pointer events: only they can hold back the
 * scrolling of the content while it is at its top.
 */
function swipeToClose(sheet: HTMLElement, body: HTMLElement, close: () => void): void {
  let start: { x: number; y: number; time: number; button: boolean; scrolled: boolean } | null = null;
  let last = { y: 0, time: 0 };
  let speed = 0;
  let pulling = false;

  function end(far: number): void {
    if (pulling) {
      sheet.classList.remove("pulled");
      sheet.style.removeProperty("transform");
      if (far > FAR || (far > TAP.points && speed > FAST)) close();
    }
    start = null;
    pulling = false;
  }

  sheet.addEventListener("touchstart", event => {
    if (event.touches.length > 1) return end(0);
    const { clientX: x, clientY: y, target } = event.touches[0]!;
    start = {
      x, y, time: event.timeStamp,
      button: !!(target as Element).closest("button"),
      scrolled: body.contains(target as Node) && body.scrollTop > 0,
    };
    last = { y, time: event.timeStamp };
    speed = 0;
  }, { passive: true });

  sheet.addEventListener("touchmove", event => {
    if (!start) return;
    const { clientX: x, clientY: y } = event.touches[0]!;
    const down = y - start.y;
    const aside = Math.abs(x - start.x);
    if (!pulling) {
      if (down === 0 && aside === 0) return;
      const held = start.button && event.timeStamp - start.time > HOLD_MS;
      // Anything but a pull down is left to scrolling, for the rest of this touch. On content that is scrolled
      // down, a pull scrolls back up; the head of the sheet can always be pulled.
      if (down <= 0 || aside > down || start.scrolled || held) return void (start = null);
      pulling = true;
      sheet.classList.add("pulled");
    }
    event.preventDefault();
    speed = (y - last.y) / Math.max(1, event.timeStamp - last.time);
    last = { y, time: event.timeStamp };
    // The first few points are left out, so that an unsteady tap does not move the sheet.
    sheet.style.transform = `translateY(${Math.max(0, down - TAP.points)}px)`;
  }, { passive: false });

  sheet.addEventListener("touchend", event => end(event.changedTouches[0]!.clientY - (start?.y ?? 0)));
  sheet.addEventListener("touchcancel", () => end(0));
}

/**
 * A tap beside the UI is a tap on the map. It is heard on the way down to the map, so the sheet is closed before
 * the map reacts, and the map can open another panel with the same tap.
 */
function onMapTap(ui: HTMLElement, tapped: () => void): void {
  let start: { id: number; x: number; y: number; time: number } | null = null;
  document.addEventListener("pointerdown", event => {
    const { pointerId: id, clientX: x, clientY: y, timeStamp: time, isPrimary } = event;
    // A second finger makes it a pinch.
    start = isPrimary && !ui.contains(event.target as Node) ? { id, x, y, time } : null;
  }, true);
  document.addEventListener("pointerup", event => {
    if (start?.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (moved <= TAP.points && event.timeStamp - start.time <= TAP.ms) tapped();
    start = null;
  }, true);
}
