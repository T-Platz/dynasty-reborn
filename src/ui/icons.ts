/**
 * The icons of src/ui/icons, by name. They are part of the bundle, so nothing loads later.
 * None of the files has an `id`, so any number of them can be on one page.
 */
import bakery from "./icons/bakery.svg?raw";
import bread from "./icons/bread.svg?raw";
import build from "./icons/build.svg?raw";
import close from "./icons/close.svg?raw";
import farm from "./icons/farm.svg?raw";
import field from "./icons/field.svg?raw";
import flour from "./icons/flour.svg?raw";
import gold from "./icons/gold.svg?raw";
import house from "./icons/house.svg?raw";
import land from "./icons/land.svg?raw";
import marketplace from "./icons/marketplace.svg?raw";
import menu from "./icons/menu.svg?raw";
import mill from "./icons/mill.svg?raw";
import move from "./icons/move.svg?raw";
import noFarm from "./icons/noFarm.svg?raw";
import noGoods from "./icons/noGoods.svg?raw";
import noMarketplace from "./icons/noMarketplace.svg?raw";
import noStorehouse from "./icons/noStorehouse.svg?raw";
import notCollected from "./icons/notCollected.svg?raw";
import remove from "./icons/remove.svg?raw";
import residents from "./icons/residents.svg?raw";
import storeFull from "./icons/storeFull.svg?raw";
import storehouse from "./icons/storehouse.svg?raw";
import town from "./icons/town.svg?raw";
import upgrade from "./icons/upgrade.svg?raw";
import wheat from "./icons/wheat.svg?raw";

/** The SVG texts themselves, for those who draw them elsewhere. */
export const ICONS = {
  bakery, bread, build, close, farm, field, flour, gold, house, land, marketplace, menu, mill, move, noFarm, noGoods,
  noMarketplace, noStorehouse, notCollected, remove, residents, storeFull, storehouse, town, upgrade, wheat,
};

export type IconName = keyof typeof ICONS;

/** An icon as an element. CSS gives it its size. Screen readers skip it: the text beside it says what it is. */
export function icon(name: IconName): HTMLSpanElement {
  const element = document.createElement("span");
  element.className = "icon";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML = ICONS[name];
  return element;
}
