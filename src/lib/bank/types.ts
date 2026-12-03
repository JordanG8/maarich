export type Topic = "powers" | "fractions";
export type TopicChoice = Topic | "all";

export type SkillId =
  | "basic" | "sign" | "product" | "quotient" | "power" | "productPower" | "quotientPower"
  | "zero" | "negative" | "fractional" | "base" | "equation" | "factor" | "compare" | "substitute"
  | "same" | "common" | "multiply" | "divide" | "mixed" | "complex" | "decimal" | "order"
  | "part" | "algebra" | "unit" | "ratio";

/**
 * How the tests prove an item. The first choice is always the answer.
 * - default: the expression (expr, else the display TeX before "=") equals the first choice and no
 *   other choice. Letters are variables, tried at several random values in range.
 * - solve: the TeX is an equation in this variable; only the first choice satisfies it.
 * - max / min: the first choice is the largest / smallest for every sample.
 * - between: only the first choice lies strictly between the two bounds.
 * at fixes values, let derives a variable from the others, samples replaces random values.
 * manual: a reason the item cannot be checked by evaluation (it is checked by its own test).
 */
export type Verify = {
  expr?: string;
  solve?: string;
  max?: boolean;
  min?: boolean;
  between?: [string, string];
  at?: Record<string, number>;
  let?: Record<string, string>;
  range?: [number, number];
  samples?: Record<string, number>[];
  manual?: string;
};

export type Item = {
  id: string;
  topic: Topic;
  skill: SkillId;
  /** 1 (warm-up) to 10 (hardest exam level). */
  level: number;
  /** Hebrew text above the expression; $…$ marks inline TeX. */
  ask?: string;
  /** The expression or equation, in TeX. */
  tex?: string;
  /** For an equation: the letter asked for, shown as "x = ?" under it. */
  unknown?: string;
  /** TeX, or Hebrew text when it starts with "@". The first is the answer. */
  choices: string[];
  /** Worked solution, one TeX line each. */
  steps: string[];
  verify?: Verify;
  /** Set on generated items: the generator's id. */
  family?: string;
};

export type Generator = {
  id: string;
  topic: Topic;
  skill: SkillId;
  level: number;
  make: (random: () => number) => Omit<Item, "id" | "topic" | "skill" | "level" | "family">;
};
