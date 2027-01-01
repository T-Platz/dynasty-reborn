# Population

## Decided

- At most 3 ranks for now, one in the first version. "Rank" and "population tier" mean the same.
- The needs of each rank grow. Meeting them unlocks the next rank, new buildings and new goods.
- **Residents pay gold as tax.** They are not needed as workers.
- **Unmet needs slow growth but never destroy anything.** Nobody falls back to a lower rank.
- **Renown depends only on residents:** their number, happiness and rank.
- **Promoting residents never lowers renown,** even if they are less happy at first because of their new needs.

## Proposals

**Happiness is the share of needs that are met,** and it counts for a whole rank, not for each house. This works because all houses draw on the same store. The player sees at most three rows, one per rank, instead of checking houses one by one. This is what makes ranks manageable on a phone.

**Needs are goods and public buildings.** Goods are consumed. A public building such as a chapel serves a number of residents anywhere on the island, so it needs no range.

**Promotion is one tap.** When a rank is fully happy, its houses can be promoted for gold and building materials. A second button promotes all that can be paid for. The house tile then shows a denser, finer cluster. A promoted house never holds fewer residents than before.

**Why renown cannot drop.** Each rank has a base value per resident. Happiness moves the value from the base of the own rank up to the base of the next one:

> value of a resident = own base + happiness × (next base − own base)

A fully happy settler is worth exactly as much as an unhappy artisan. Only happy residents can be promoted, so promotion never costs anything and every met need adds value. The highest rank gets an upper value as well. In addition, the best value of the run counts, so moving a house or a short bread shortage does no harm.

**Happier residents pay more tax.** So happiness matters during a run too.

| Rank (working name) | Needs |
| --- | --- |
| Settlers | bread |
| Artisans | Settlers' needs, cloth, a chapel |
| Notables | all of the above, tools or a luxury good, one more public building |
