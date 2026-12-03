import type { Item, SkillId, Topic, Verify } from "./types";

const split = (text: string) => text.split(" | ").map((part) => part.trim()).filter(Boolean);

type Extra = { ask?: string; verify?: Verify };

/**
 * Compact authoring: choices and steps are " | "-separated TeX, and the first choice is the answer
 * (the game shuffles them). A verify.solve item shows "x = ?" under its equation.
 */
export function author(topic: Topic) {
  return (id: string, level: number, skill: SkillId, tex: string, choices: string, steps: string, extra: Extra = {}): Item => ({
    id, topic, level, skill,
    ...(tex ? { tex } : {}),
    ...(extra.verify?.solve ? { unknown: extra.verify.solve } : {}),
    ...(extra.ask ? { ask: extra.ask } : {}),
    ...(extra.verify ? { verify: extra.verify } : {}),
    choices: split(choices),
    steps: split(steps),
  });
}
