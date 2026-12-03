import { describe, expect, it } from "vitest";
import { applyAnswer, arrange, chance, pickNext, startLevel, type Progress } from "./engine";

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const fresh = (): Progress => ({
  level: { powers: startLevel, fractions: startLevel },
  answered: { powers: 0, fractions: 0 },
  history: [],
  seen: {},
});

/** A learner whose true level is fixed: right with the model's chance at each difficulty. */
function simulate(trueLevel: number, answers: number, seed: number) {
  const random = seeded(seed);
  let progress = fresh();
  const outcomes: { difficulty: number; correct: boolean; level: number }[] = [];
  for (let i = 0; i < answers; i++) {
    const item = pickNext(progress, "powers", random, i);
    const correct = random() < chance(trueLevel, item.level);
    progress = applyAnswer(progress, item, correct, 4000, i).progress;
    outcomes.push({ difficulty: item.level, correct, level: progress.level.powers });
  }
  return { progress, outcomes };
}

describe("adaptive loop", () => {
  it("starts with warm-ups", () => {
    const random = seeded(1);
    const first = pickNext(fresh(), "powers", random, 0);
    expect(first.level).toBeLessThanOrEqual(2);
  });

  it("climbs fast for a strong learner", () => {
    const { outcomes } = simulate(8, 25, 3);
    expect(outcomes[14].level).toBeGreaterThan(5);
  });

  it("settles near the learner's level and keeps them near 70%", () => {
    for (const [trueLevel, seed] of [[3, 11], [5, 12], [7.5, 13]] as const) {
      let right = 0;
      let total = 0;
      let levelSum = 0;
      for (let run = 0; run < 12; run++) {
        const { outcomes } = simulate(trueLevel, 120, seed * 100 + run);
        const settled = outcomes.slice(40);
        right += settled.filter((outcome) => outcome.correct).length;
        total += settled.length;
        levelSum += settled.reduce((sum, outcome) => sum + outcome.level, 0) / settled.length;
      }
      expect(levelSum / 12, `level ${trueLevel}`).toBeGreaterThan(trueLevel - 1);
      expect(levelSum / 12, `level ${trueLevel}`).toBeLessThan(trueLevel + 1);
      expect(right / total, `accuracy at ${trueLevel}`).toBeGreaterThan(0.62);
      expect(right / total, `accuracy at ${trueLevel}`).toBeLessThan(0.78);
    }
  });

  it("does not repeat a bank question soon", () => {
    const { progress } = simulate(5, 80, 21);
    const ids = progress.history.filter((answer) => !answer.family).map((answer) => answer.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("alternates topics in mixed mode", () => {
    const random = seeded(5);
    let progress = fresh();
    for (let i = 0; i < 60; i++) {
      const item = pickNext(progress, "all", random, i);
      progress = applyAnswer(progress, item, true, 3000, i).progress;
    }
    const topics = progress.history.map((answer) => answer.topic);
    expect(topics.filter((topic) => topic === "powers").length).toBeGreaterThan(15);
    expect(topics.filter((topic) => topic === "fractions").length).toBeGreaterThan(15);
    for (let i = 3; i < topics.length; i++) expect(new Set(topics.slice(i - 3, i + 1)).size).toBeGreaterThan(1);
  });

  it("sorts plain numbers and shuffles the rest", () => {
    const random = seeded(9);
    const numbers = { id: "n", topic: "powers" as const, skill: "basic" as const, level: 1, steps: [] as string[], choices: ["32", "10", "-4", "64"] };
    expect(arrange({ ...numbers, choices: [...numbers.choices] }, random).map((index) => numbers.choices[index])).toEqual(["-4", "10", "32", "64"]);
    const positions = new Set<number>();
    for (let i = 0; i < 40; i++) positions.add(arrange({ ...numbers, choices: ["a^{2}", "a", "2a", "a^{3}"] }, random).indexOf(0));
    expect(positions.size).toBe(4);
  });
});
