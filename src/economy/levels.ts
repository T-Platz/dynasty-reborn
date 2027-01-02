/** What a level does. How much it costs is in `prices.ts`. */
import { LEVEL_GAIN, MILESTONES } from "../data/rules";

const LAST_LISTED = MILESTONES.levels[MILESTONES.levels.length - 1]!;

function milestonesReached(level: number): number {
  if (level >= LAST_LISTED) return MILESTONES.levels.length + Math.floor((level - LAST_LISTED) / MILESTONES.thenEvery);
  let reached = 0;
  while (MILESTONES.levels[reached]! <= level) reached += 1;
  return reached;
}

/** How strong a building is compared with level 1. Takes the same short time at every level. */
export function effect(level: number): number {
  return (1 + LEVEL_GAIN * (level - 1)) * MILESTONES.factor ** milestonesReached(level);
}

/** The first milestone above `level`. */
export function nextMilestone(level: number): number {
  const listed = MILESTONES.levels.find(milestone => milestone > level);
  if (listed !== undefined) return listed;
  return LAST_LISTED + (Math.floor((level - LAST_LISTED) / MILESTONES.thenEvery) + 1) * MILESTONES.thenEvery;
}

/** Three levels above `level` to upgrade to: the next full ten and the following milestones, lowest first. */
export function goals(level: number): number[] {
  const found = new Set([(Math.floor(level / 10) + 1) * 10]);
  for (let next = nextMilestone(level); found.size < 3; next = nextMilestone(next)) found.add(next);
  return [...found].sort((a, b) => a - b);
}
