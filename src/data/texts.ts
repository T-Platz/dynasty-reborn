/**
 * All texts of the game, one section per part of the screen.
 * A panel adds its texts inside its own section only, so that work on two panels never collides.
 */
import type { BuildingType } from "./buildings";
import type { Good } from "./goods";

const buildings: Record<BuildingType, string> = {
  farm: "Farm",
  field: "Field",
  mill: "Mill",
  bakery: "Bakery",
  storehouse: "Storehouse",
  house: "House",
  marketplace: "Marketplace",
};

const goods: Record<Good, string> = {
  wheat: "Wheat",
  flour: "Flour",
  bread: "Bread",
};

export const TEXTS = {
  buildings,

  goods,

  frame: {
    gold: "Gold",
    residents: "residents",
    bread: "Bread",
    perMinute: "/min",
    build: "Build",
    land: "Land",
    town: "Town",
    menu: "Menu",
  },

  sheet: {
    close: "Close",
  },

  parts: {
    /** Said by a button that is too expensive, before the missing gold. */
    need: "Need",
  },

  buildingPanel: {
  },

  townPanel: {
  },

  returnCard: {
  },

  upgradeMenu: {
  },

  buildBar: {
  },

  landMode: {
  },
};
