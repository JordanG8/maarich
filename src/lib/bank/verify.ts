import { evaluate, same, sides, variables, type Env } from "../math/evaluate";
import type { Item } from "./types";

// Proves an item: the first choice is right and every other choice is wrong. Returns the
// problems found, so a test can list them all at once.

const sampleCount = 5;

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function samples(item: Item, sources: string[]): Env[] {
  const spec = item.verify ?? {};
  if (spec.samples) return spec.samples;
  const derived = new Set(Object.keys(spec.let ?? {}));
  const free = new Set<string>();
  for (const source of [...sources, ...Object.values(spec.let ?? {})]) {
    for (const name of variables(source)) if (!derived.has(name) && name !== spec.solve) free.add(name);
  }
  const [low, high] = spec.range ?? [1.2, 3.7];
  const random = rng(item.id.split("").reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7));
  return Array.from({ length: sampleCount }, () => {
    const env: Env = {};
    for (const name of free) env[name] = spec.at?.[name] ?? low + random() * (high - low);
    for (const [name, source] of Object.entries(spec.let ?? {})) env[name] = evaluate(source, env);
    return env;
  });
}

export function verify(item: Item): string[] {
  const spec = item.verify ?? {};
  const problems: string[] = [];
  const fail = (message: string) => problems.push(`${item.id}: ${message}`);
  if (item.choices.length !== 4) fail(`has ${item.choices.length} choices`);
  if (spec.manual) return problems;

  const source = spec.expr ?? item.tex ?? "";
  try {
    const envs = samples(item, [source, ...item.choices]);
    const values = envs.map((env) => item.choices.map((choice) => evaluate(choice, env)));

    // No two choices may be the same number.
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (values.every((row) => same(row[i], row[j]) || (Number.isNaN(row[i]) && Number.isNaN(row[j])))) {
          fail(`choices ${i + 1} and ${j + 1} are equal`);
        }
      }
    }

    if (spec.solve) {
      const [left, right] = sides(source);
      envs.forEach((env, row) => {
        item.choices.forEach((_, index) => {
          const at = { ...env, [spec.solve!]: values[row][index] };
          const holds = same(evaluate(left, at), evaluate(right, at));
          if (index === 0 && !holds) fail(`answer ${item.choices[0]} does not solve ${source}`);
          if (index > 0 && holds && row === 0) fail(`choice ${index + 1} also solves ${source}`);
        });
      });
    } else if (spec.max || spec.min) {
      values.forEach((row) => {
        const winner = row.every((value, index) => index === 0 || (spec.max ? row[0] > value : row[0] < value));
        if (!winner) fail(`answer is not the ${spec.max ? "largest" : "smallest"} at ${row.join(", ")}`);
      });
    } else if (spec.between) {
      const [low, high] = spec.between.map((bound) => evaluate(bound));
      values[0].forEach((value, index) => {
        const inside = value > low && value < high;
        if (index === 0 && !inside) fail("answer is not between the bounds");
        if (index > 0 && inside) fail(`choice ${index + 1} is also between the bounds`);
      });
    } else {
      const [left] = sides(source);
      envs.forEach((env, row) => {
        const target = evaluate(left, env);
        if (!Number.isFinite(target)) fail(`expression is ${target}`);
        if (!same(values[row][0], target)) fail(`answer ${values[row][0]} but expression is ${target}`);
      });
      for (let index = 1; index < 4; index++) {
        if (envs.every((env, row) => same(values[row][index], evaluate(left, env)))) fail(`choice ${index + 1} is also right`);
      }
    }
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  return problems;
}
