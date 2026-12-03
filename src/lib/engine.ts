import { bankByTopic, generate, generatorsByTopic } from "./bank";
import type { Item, SkillId, Topic, TopicChoice } from "./bank/types";

// The adaptive loop. A learner has a level per topic on the same 1–10 scale as the questions,
// defined so that a question at your level is answered right 70% of the time: the flow zone.
// After each answer the level moves by how surprising the answer was (an Elo step), so the first
// questions climb fast from warm-ups and the steps shrink as the estimate settles.

export const target = 0.7;
export const startLevel = 1;
const slope = 0.8; // log-odds per level of difficulty
const offset = Math.log(target / (1 - target));

export const clampLevel = (level: number) => Math.min(10, Math.max(1, level));

/** The chance of a right answer to a question of this difficulty, at this level. */
export function chance(level: number, difficulty: number) {
  return 1 / (1 + Math.exp(-(slope * (level - difficulty) + offset)));
}

/** Big steps while the level is unknown, settling to a steady 0.3. */
export function stepSize(answered: number) {
  return Math.max(0.3, 1.4 / Math.sqrt(1 + answered / 5));
}

export function nextLevel(level: number, difficulty: number, correct: boolean, answered: number) {
  return clampLevel(level + stepSize(answered) * (Number(correct) - chance(level, difficulty)));
}

export type Answer = {
  id: string;
  family?: string;
  topic: Topic;
  skill: SkillId;
  difficulty: number;
  correct: boolean;
  ms: number;
  at: number;
  /** The topic level before and after this answer. */
  before: number;
  after: number;
};

export type Progress = {
  level: Record<Topic, number>;
  answered: Record<Topic, number>;
  history: Answer[];
  seen: Record<string, { right: number; wrong: number }>;
};

export const historyLimit = 500;

/** Applies one answer: the new level, the history and the per-question record. */
export function applyAnswer<T extends Progress>(progress: T, item: Item, correct: boolean, ms: number, at: number): { progress: T; answer: Answer } {
  const before = progress.level[item.topic];
  const after = nextLevel(before, item.level, correct, progress.answered[item.topic]);
  const answer: Answer = {
    id: item.id, ...(item.family ? { family: item.family } : {}), topic: item.topic, skill: item.skill,
    difficulty: item.level, correct, ms, at, before, after,
  };
  const key = item.family ?? item.id;
  const seen = progress.seen[key] ?? { right: 0, wrong: 0 };
  return {
    answer,
    progress: {
      ...progress,
      level: { ...progress.level, [item.topic]: after },
      answered: { ...progress.answered, [item.topic]: progress.answered[item.topic] + 1 },
      history: [...progress.history, answer].slice(-historyLimit),
      seen: { ...progress.seen, [key]: correct ? { ...seen, right: seen.right + 1 } : { ...seen, wrong: seen.wrong + 1 } },
    },
  };
}

function chooseTopic(progress: Progress, random: () => number): Topic {
  const last = progress.history.slice(-3).map((answer) => answer.topic);
  if (last.length === 3 && last.every((topic) => topic === last[0])) return last[0] === "powers" ? "fractions" : "powers";
  return random() < 0.5 ? "powers" : "fractions";
}

/**
 * The next question: the one nearest your level, with some jitter so the order is not fixed.
 * Questions you have not met get a head start; ones answered in the last 80 wait their turn.
 * Generated drills compete at their own level, and a drill family rests for 4 questions.
 */
export function pickNext(progress: Progress, choice: TopicChoice, random: () => number, seed: number): Item {
  const topic = choice === "all" ? chooseTopic(progress, random) : choice;
  const level = progress.level[topic];
  const recent = new Set(progress.history.slice(-80).map((answer) => answer.id));
  const resting = new Set(progress.history.slice(-4).flatMap((answer) => answer.family ? [answer.family] : []));
  let best: { score: number; make: () => Item } | null = null;
  const consider = (score: number, make: () => Item) => { if (!best || score < best.score) best = { score, make }; };

  for (const item of bankByTopic[topic]) {
    if (recent.has(item.id)) continue;
    const seen = progress.seen[item.id];
    let score = Math.abs(item.level - level) + random() * 0.6;
    if (!seen) score -= 0.3;
    else if (seen.wrong >= seen.right) score -= 0.15;
    consider(score, () => item);
  }
  for (const generator of generatorsByTopic[topic]) {
    if (resting.has(generator.id)) continue;
    consider(Math.abs(generator.level - level) + random() * 0.6 + 0.1, () => generate(generator, seed, random));
  }
  // Something is always free: there are more drill families than rest slots.
  return (best as { make: () => Item } | null)!.make();
}

const plainNumber = /^-?\d+(\.\d+)?$/u;

/** Display order of the choices: shuffled, or ascending when they are all plain numbers. */
export function arrange(item: Item, random: () => number): number[] {
  const order = item.choices.map((_, index) => index);
  if (item.choices.every((choice) => plainNumber.test(choice))) {
    return order.sort((a, b) => Number(item.choices[a]) - Number(item.choices[b]));
  }
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
