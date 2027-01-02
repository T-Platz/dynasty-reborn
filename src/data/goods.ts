/** All goods, in the order of the chain: each one is made from the ones before it. */
export const GOODS = ["wheat", "flour", "bread"] as const;

export type Good = (typeof GOODS)[number];
