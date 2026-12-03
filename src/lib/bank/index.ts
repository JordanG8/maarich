import { fractions } from "./fractions";
import { generators } from "./generators";
import { powers } from "./powers";
import type { Generator, Item, Topic } from "./types";

export const bank: Item[] = [...powers, ...fractions];
export { generators };

export const bankByTopic: Record<Topic, Item[]> = { powers, fractions };
export const generatorsByTopic: Record<Topic, Generator[]> = {
  powers: generators.filter((generator) => generator.topic === "powers"),
  fractions: generators.filter((generator) => generator.topic === "fractions"),
};

export function generate(generator: Generator, seed: number, random: () => number): Item {
  return { ...generator.make(random), id: `${generator.id}:${seed}`, topic: generator.topic, skill: generator.skill, level: generator.level, family: generator.id };
}
