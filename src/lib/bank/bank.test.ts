import katex from "katex";
import { describe, expect, it } from "vitest";
import { macros } from "../math/macros";
import { bank, generate, generators } from "./index";
import { skills } from "./skills";
import type { Item } from "./types";
import { verify } from "./verify";

function render(tex: string) {
  katex.renderToString(tex, { throwOnError: true, strict: "error", macros: { ...macros } });
}

function texOf(item: Item) {
  const inline = (item.ask ?? "").split("$").filter((_, index) => index % 2 === 1);
  return [item.tex, ...item.choices.filter((choice) => !choice.startsWith("@")), ...item.steps, ...inline]
    .filter((tex): tex is string => Boolean(tex));
}

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("question bank", () => {
  it("proves every answer key and every distractor", () => {
    expect(bank.flatMap(verify)).toEqual([]);
  });

  it("catches a wrong key, a second right answer and a wrong solution", () => {
    const base = { topic: "powers" as const, skill: "product" as const, level: 1, steps: [] as string[] };
    expect(verify({ ...base, id: "wrong", tex: "2^{2}\\cdot 2^{3} = ?", choices: ["2^{6}", "2^{5}", "4^{5}", "4^{6}"] })).not.toEqual([]);
    expect(verify({ ...base, id: "twice", tex: "2^{2}\\cdot 2^{3} = ?", choices: ["2^{5}", "32", "4^{5}", "4^{6}"] })).not.toEqual([]);
    expect(verify({ ...base, id: "solve", tex: "2^{x} = 8", choices: ["4", "3", "2", "1"], verify: { solve: "x" } })).not.toEqual([]);
    expect(verify({ ...base, id: "vars", tex: "a^{2}a^{3} = ?", choices: ["a^{6}", "a^{5}", "a", "2a"] })).not.toEqual([]);
    expect(verify({ ...base, id: "max", choices: ["2", "3", "1", "0"], verify: { max: true } })).not.toEqual([]);
  });

  it("has unique ids, known skills and levels from 1 to 10", () => {
    expect(new Set(bank.map((item) => item.id)).size).toBe(bank.length);
    for (const item of bank) {
      expect(skills[item.skill], item.id).toBeDefined();
      expect(skills[item.skill].topic, item.id).toBe(item.topic);
      expect(item.level).toBeGreaterThanOrEqual(1);
      expect(item.level).toBeLessThanOrEqual(10);
    }
  });

  it("covers every level of both topics", () => {
    for (const topic of ["powers", "fractions"] as const) {
      for (let level = 1; level <= 9; level++) {
        const count = bank.filter((item) => item.topic === topic && item.level >= level && item.level < level + 1).length;
        expect(count, `${topic} level ${level}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("renders all TeX", () => {
    for (const item of bank) for (const tex of texOf(item)) expect(() => render(tex), `${item.id}: ${tex}`).not.toThrow();
    for (const skill of Object.values(skills)) {
      expect(() => render(skill.rule), skill.name).not.toThrow();
      for (const tex of skill.tip.split("$").filter((_, index) => index % 2 === 1)) expect(() => render(tex)).not.toThrow();
    }
  });

  it("checks the items that cannot be evaluated directly", () => {
    // p116: 4^6 · 5^11 = 2 · 10^11 has 12 digits.
    expect(String(4n ** 6n * 5n ** 11n).length).toBe(12);
    // p123: 2^a · 4^b = 32 and 3^a · 9^-b = 3 give a + 2b = 5 and a − 2b = 1, so a = 3, b = 1.
    expect(2 ** 3 * 4 ** 1).toBe(32);
    expect(3 ** 3 * 9 ** -1).toBe(3);
    // f085: girls − boys = 3/5 − 2/5 of the class = 12, so the class is 60.
    expect((3 / 5 - 2 / 5) * 60).toBeCloseTo(12);
    for (const n of [30, 48, 72]) expect((3 / 5 - 2 / 5) * n).not.toBeCloseTo(12);
  });
});

describe("generators", () => {
  for (const generator of generators) {
    it(`${generator.id} always makes a proven item`, () => {
      const random = seeded(generator.id.length * 977);
      for (let seed = 0; seed < 300; seed++) {
        const item = generate(generator, seed, random);
        expect(verify(item)).toEqual([]);
        for (const tex of texOf(item)) expect(() => render(tex), tex).not.toThrow();
      }
    });
  }
});
