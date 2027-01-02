import { describe, expect, it } from "vitest";
import { LEVEL_GAIN, MILESTONES } from "../data/rules";
import { effect, goals, nextMilestone } from "./levels";

const TOP = 2000;
const LEVELS = Array.from({ length: TOP }, (_, i) => i + 1);

// All milestones written out, far enough above the highest level that is tested.
const milestones = [...MILESTONES.levels];
while (milestones.at(-1)! <= TOP + 3 * MILESTONES.thenEvery) milestones.push(milestones.at(-1)! + MILESTONES.thenEvery);

describe("effect", () => {
  it("is 1 at level 1", () => {
    expect(effect(1)).toBe(1);
  });

  it("adds the same for every level and multiplies at every milestone", () => {
    for (const level of LEVELS) {
      const reached = milestones.filter(milestone => milestone <= level).length;
      const expected = (1 + LEVEL_GAIN * (level - 1)) * MILESTONES.factor ** reached;
      expect(effect(level) / expected, `level ${level}`).toBeCloseTo(1, 12);
    }
  });

  it("stays a number and keeps growing up to a very high level", () => {
    for (const level of LEVELS.slice(1)) {
      expect(Number.isFinite(effect(level)), `level ${level}`).toBe(true);
      expect(effect(level), `level ${level}`).toBeGreaterThan(effect(level - 1));
    }
  });
});

describe("nextMilestone", () => {
  it("is the first milestone above the level, without end", () => {
    for (const level of LEVELS) {
      expect(nextMilestone(level), `level ${level}`).toBe(milestones.find(milestone => milestone > level));
    }
  });
});

describe("goals", () => {
  it("gives the next full ten and the following milestones, three in all and none twice", () => {
    for (const level of LEVELS) {
      const ten = (Math.floor(level / 10) + 1) * 10;
      const above = milestones.filter(milestone => milestone > level);
      const expected = [...new Set([ten, ...above])].slice(0, 3).sort((a, b) => a - b);
      expect(goals(level), `level ${level}`).toEqual(expected);
    }
  });
});
