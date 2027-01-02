/** One second of the economy. The order of the steps and the reasons are in vault/architecture.md. */
import { BUILDINGS } from "../data/buildings";
import { GOODS, type Good } from "../data/goods";
import { findLinks, type Links } from "./links";
import { baseTax, breadNeed, breadTax, collectingPower, output, residents, speed, storeRoom, yardSize } from "./rates";
import { share } from "./share";
import type { Forever, Run } from "./types";

/**
 * All that is fixed until the town changes. Positions instead of buildings, so it also fits a copy of the run.
 *
 * Everything that changes, next to its limit:
 * - stocks: `run.store[good]` and `ready.limits[good]`
 * - yards and speed-ups, for each of `ready.producers`: `run.buildings[at].yard` and `yardLimit`, `run.buildings[at].boost`
 *
 * Stocks and yards can lie above their limit after it shrank.
 */
export interface Ready {
  /** One entry per building, in the order of `run.buildings`. */
  links: Links;
  producers: Producer[];
  storehouses: Storehouse[];
  /** How much of each good fits into the store. */
  limits: Record<Good, number>;
  residents: {
    all: number;
    withMarketplace: number;
    /** Per second: the bread they want, the gold they pay anyway, and the gold they pay on top when fed in full. */
    breadNeed: number;
    baseTax: number;
    breadTax: number;
  };
  /** Only for `tick`. */
  work: Work;
}

/** A building that makes goods. */
export interface Producer {
  id: number;
  /** Position in `run.buildings`. */
  at: number;
  good: Good;
  /** Goods per second at normal speed. */
  output: number;
  yardLimit: number;
  /** Positions in `run.buildings` of those in range. Empty: it cannot use the store. */
  storehouses: number[];
}

export interface Storehouse {
  id: number;
  /** Position in `run.buildings`. */
  at: number;
  /** Goods per second that it can collect. */
  power: number;
}

/**
 * What happened in the last second. Lives as long as the run and is filled by every `tick`.
 * Buildings are found by id, so it can still be read after the town has changed. A new building is missing until the next tick.
 */
export interface Flows {
  /** Gold that came in. */
  gold: number;
  /** Which part of their bread the residents with a marketplace got, from 0 to 1. Without such residents it is 1. */
  breadShare: number;
  goods: Record<Good, { made: number; used: number }>;
  producers: Map<number, ProducerFlow>;
  storehouses: Map<number, StorehouseFlow>;
  /** The town that the two maps belong to. */
  ready: Ready | null;
}

/**
 * Goods in the yard of one producer, `made` <= `fits` <= `could`:
 * - `fits` below `could`: its yard is full. Because it has no storehouse in range (see `Producer`),
 *   because the storehouses are overloaded (`notCollected` above 0) or because the store is full (`noRoom` above 0).
 * - `made` below `fits`: it lacks its ingredient.
 *
 * Differences below a billionth are rounding.
 */
export interface ProducerFlow {
  /** What it makes when nothing holds it up, tapping included. */
  could: number;
  /** As much of it as the yard had room for. */
  fits: number;
  made: number;
  /** Ingredient for all that fits. Both are 0 if it needs none. */
  wanted: number;
  got: number;
  /**
   * What stayed in the yard, under the reason whose removal would help. Never both at once, and both 0 without a storehouse in range.
   * `noRoom`: the store is full or settles just below its limit, and more collecting power would only fill it sooner.
   * `notCollected`: the storehouses in range cannot carry more.
   */
  notCollected: number;
  noRoom: number;
}

export interface StorehouseFlow {
  /** Goods it can collect. */
  could: number;
  collected: number;
}

/** What `share` needs, kept so that `tick` creates no objects. */
interface Sharing {
  /** For each giver the positions of its takers. */
  links: number[][];
  offers: Float64Array;
  wants: Float64Array;
  /** What each taker received. Added up, because "wanted minus left" is not exact when little is moved and much is wanted. */
  got: Float64Array;
  move: (giver: number, taker: number, amount: number) => void;
}

/** All that happens with one good before it is collected: `suppliers` give their `from` to `makers`. */
interface Step {
  good: Good;
  makers: Producer[];
  from?: { good: Good; amount: number };
  suppliers: Producer[];
  supply: Sharing;
}

interface Work {
  /** In the order of the chain. */
  steps: Step[];
  /** The producers with a storehouse in range. */
  collectable: Producer[];
  /**
   * Here the storehouses are the givers: they offer their power, and the yards want it for their goods.
   * So an overloaded storehouse takes the same part of every yard. The other way round, it would take the same amount from
   * a small yard as from a large one.
   */
  collecting: Sharing;
  /** Which part of the goods waiting in yards fits into the store. */
  fitting: Record<Good, number>;
}

const perGood = <T>(make: (good: Good) => T) => Object.fromEntries(GOODS.map(good => [good, make(good)])) as Record<Good, T>;

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

/** Needed again after every change of the town. Speed-ups, gold and goods do not count as one. */
export function prepare(run: Run, _forever: Forever): Ready {
  const { buildings } = run;
  const links = findLinks(buildings);

  const storehouses: Storehouse[] = [];
  buildings.forEach((building, at) => {
    if (BUILDINGS[building.type].collects) storehouses.push({ id: building.id, at, power: collectingPower(building) });
  });

  const producers: Producer[] = [];
  buildings.forEach((building, at) => {
    const { makes } = BUILDINGS[building.type];
    if (!makes) return;
    const normal = output(building, links.fields[at]!.length);
    producers.push({
      id: building.id,
      at,
      good: makes.good,
      output: normal,
      yardLimit: yardSize(normal),
      storehouses: links.storehouses[at]!,
    });
  });

  const collectable = producers.filter(producer => producer.storehouses.length > 0);

  const room = sum(buildings.map(storeRoom));
  const all = sum(buildings.map(residents));
  const withMarketplace = sum(buildings.map((building, at) => (links.marketplaces[at]!.length > 0 ? residents(building) : 0)));

  return {
    links,
    producers,
    storehouses,
    limits: perGood(() => room),
    residents: {
      all,
      withMarketplace,
      breadNeed: breadNeed(withMarketplace),
      baseTax: baseTax(all),
      breadTax: breadTax(withMarketplace),
    },
    work: {
      steps: GOODS.map(good => supplyStep(good, producers, links)),
      collectable,
      collecting: sharing(storehouses, collectable, (giver, taker) => taker.storehouses.includes(giver.at)),
      fitting: perGood(() => 0),
    },
  };
}

function supplyStep(good: Good, producers: Producer[], links: Links): Step {
  const from = Object.values(BUILDINGS).find(({ makes }) => makes?.good === good)?.makes?.from;
  const makers = producers.filter(producer => producer.good === good);
  const suppliers = producers.filter(producer => producer.good === from?.good);
  const supply = sharing(suppliers, makers, (giver, taker) => links.suppliers[taker.at]!.includes(giver.at));
  return { good, makers, from, suppliers, supply };
}

function sharing<Giver, Taker>(givers: Giver[], takers: Taker[], linked: (giver: Giver, taker: Taker) => boolean): Sharing {
  const got = new Float64Array(takers.length);
  return {
    links: givers.map(giver => [...takers.keys()].filter(j => linked(giver, takers[j]!))),
    offers: new Float64Array(givers.length),
    wants: new Float64Array(takers.length),
    got,
    move: (_, taker, amount) => {
      got[taker]! += amount;
    },
  };
}

/** One per run, before its first `tick`. */
export function newFlows(): Flows {
  return {
    gold: 0,
    breadShare: 1,
    goods: perGood(() => ({ made: 0, used: 0 })),
    producers: new Map(),
    storehouses: new Map(),
    ready: null,
  };
}

/** Gives every building of a changed town its place in `flows`. */
function match(flows: Flows, ready: Ready): void {
  const nothing = { could: 0, fits: 0, made: 0, wanted: 0, got: 0, notCollected: 0, noRoom: 0 };
  flows.producers = new Map(ready.producers.map(({ id }) => [id, { ...nothing }]));
  flows.storehouses = new Map(ready.storehouses.map(({ id, power }) => [id, { could: power, collected: 0 }]));
  flows.ready = ready;
}

/** Plays exactly one second. `ready` belongs to the town as it is now. */
export function tick(run: Run, ready: Ready, flows: Flows): void {
  if (flows.ready !== ready) match(flows, ready);
  for (const good of GOODS) {
    flows.goods[good].made = 0;
    flows.goods[good].used = 0;
  }
  eatAndPay(run, ready, flows);
  for (const step of ready.work.steps) produce(run, step, flows);
  collect(run, ready, flows);
  for (const { at } of ready.producers) {
    const building = run.buildings[at]!;
    if (building.boost > 0) building.boost = Math.max(0, building.boost - 1);
  }
  run.seconds += 1;
}

function eatAndPay(run: Run, { residents: people }: Ready, flows: Flows): void {
  const eaten = Math.min(people.breadNeed, run.store.bread);
  run.store.bread -= eaten;
  flows.goods.bread.used += eaten;
  flows.breadShare = people.breadNeed > 0 ? eaten / people.breadNeed : 1;
  flows.gold = people.baseTax + people.breadTax * flows.breadShare;
  run.gold += flows.gold;
}

/** All makers of one good fetch their ingredient and work. */
function produce(run: Run, { good, makers, from, suppliers, supply }: Step, flows: Flows): void {
  for (let j = 0; j < makers.length; j++) {
    const maker = makers[j]!;
    const building = run.buildings[maker.at]!;
    const flow = flows.producers.get(maker.id)!;
    flow.could = maker.output * speed(building);
    flow.fits = Math.min(flow.could, roomLeft(building.yard, maker.yardLimit));
    flow.wanted = from ? flow.fits * from.amount : 0;
    supply.wants[j] = flow.wanted;
  }
  if (from) {
    fetchFromYards(run, suppliers, supply);
    fetchFromStore(run, from.good, makers, supply);
  }
  for (let j = 0; j < makers.length; j++) {
    const maker = makers[j]!;
    const building = run.buildings[maker.at]!;
    const flow = flows.producers.get(maker.id)!;
    flow.got = supply.got[j]!;
    flow.made = from ? Math.min(flow.fits, flow.got / from.amount) : flow.fits;
    building.yard = filled(building.yard, flow.made, maker.yardLimit);
    flows.goods[good].made += flow.made;
    if (from) flows.goods[from.good].used += flow.got;
  }
}

/** Afterwards `wants` holds what the makers still need. */
function fetchFromYards(run: Run, suppliers: Producer[], { links, offers, wants, got, move }: Sharing): void {
  for (let i = 0; i < suppliers.length; i++) offers[i] = run.buildings[suppliers[i]!.at]!.yard;
  got.fill(0);
  share(offers, wants, links, move);
  for (let i = 0; i < suppliers.length; i++) run.buildings[suppliers[i]!.at]!.yard = offers[i]!;
}

/** All makers with a storehouse in range get the same part of what they still need. */
function fetchFromStore(run: Run, good: Good, makers: Producer[], { wants, got }: Sharing): void {
  let wanted = 0;
  for (let j = 0; j < makers.length; j++) if (makers[j]!.storehouses.length > 0) wanted += wants[j]!;
  if (wanted === 0) return;
  const part = Math.min(1, run.store[good] / wanted);
  for (let j = 0; j < makers.length; j++) if (makers[j]!.storehouses.length > 0) got[j]! += wants[j]! * part;
  run.store[good] = Math.max(0, run.store[good] - wanted);
}

/** Storehouses collect what waits in the yards. If the store has no room for all of a good, each of its yards offers the same part. */
function collect(run: Run, { storehouses, limits, work }: Ready, flows: Flows): void {
  const { collectable, fitting } = work;
  const { links, offers, wants, got, move } = work.collecting;
  for (const good of GOODS) {
    let waiting = 0;
    for (const producer of collectable) if (producer.good === good) waiting += run.buildings[producer.at]!.yard;
    fitting[good] = waiting > 0 ? Math.min(1, roomLeft(run.store[good], limits[good]) / waiting) : 0;
  }
  for (let i = 0; i < storehouses.length; i++) offers[i] = storehouses[i]!.power;
  for (let j = 0; j < collectable.length; j++) {
    const { at, good } = collectable[j]!;
    wants[j] = run.buildings[at]!.yard * fitting[good];
  }

  got.fill(0);
  share(offers, wants, links, move);

  for (let j = 0; j < collectable.length; j++) {
    const { at, good } = collectable[j]!;
    const building = run.buildings[at]!;
    building.yard = Math.max(0, building.yard - got[j]!); // the limit only catches rounding
    run.store[good] = filled(run.store[good], got[j]!, limits[good]);
  }
  for (const { at, id, good } of collectable) {
    const { yard } = run.buildings[at]!;
    const flow = flows.producers.get(id)!;
    // Large yards can hold more than even an empty store has room for. Then the storehouses are still what is missing.
    const storeIsFull = fitting[good] < 1 && run.store[good] > limits[good] / 2;
    flow.noRoom = storeIsFull ? yard : 0;
    flow.notCollected = storeIsFull ? 0 : yard;
  }
  for (let i = 0; i < storehouses.length; i++) {
    const { id, power } = storehouses[i]!;
    flows.storehouses.get(id)!.collected = power - offers[i]!;
  }
}

/** None if more is there than the limit allows, which happens after the limit shrank. */
const roomLeft = (amount: number, limit: number) => Math.max(0, limit - amount);

/** Adds goods that fit. The limit only catches rounding. */
const filled = (amount: number, added: number, limit: number) => (added > 0 ? Math.min(limit, amount + added) : amount);
