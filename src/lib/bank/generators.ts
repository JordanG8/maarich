import { evaluate, same } from "../math/evaluate";
import type { Generator } from "./types";

// Drills with fresh numbers every time, so the loop never runs dry at the levels where fluency
// matters most. Each distractor is a classic mistake for its rule; duplicates by value are dropped.

type Random = () => number;
const int = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1));
const pick = <T,>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)];
const gcd = (a: number, b: number): number => b === 0 ? Math.abs(a) : gcd(b, a % b);

/** A reduced fraction in TeX: integers stay integers, the sign goes in front. */
export function frac(numerator: number, denominator: number) {
  if (denominator < 0) { numerator = -numerator; denominator = -denominator; }
  const divisor = gcd(numerator, denominator) || 1;
  const n = numerator / divisor;
  const d = denominator / divisor;
  if (d === 1) return String(n);
  return n < 0 ? `-\\frac{${-n}}{${d}}` : `\\frac{${n}}{${d}}`;
}

/** A decimal in TeX from an integer and a count of places: (6, 3) is 0.006. */
export function decimal(digits: number, places: number) {
  if (places <= 0) return String(digits * 10 ** -places);
  const text = String(Math.abs(digits)).padStart(places + 1, "0");
  const whole = text.slice(0, -places);
  const fraction = text.slice(-places).replace(/0+$/u, "");
  return `${digits < 0 ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

const pow = (base: number | string, exponent: number | string) => `${base}^{${exponent}}`;

/** Near misses for when the mistakes collide: a neighbouring exponent, numerator or number. */
function nearby(answer: string): string[] {
  const power = /^(\d+)\^\{(-?\d+)\}$/u.exec(answer);
  if (power) {
    const base = Number(power[1]);
    const exponent = Number(power[2]);
    return [pow(base, exponent + 1), pow(base, exponent - 1), pow(base, exponent + 2), pow(base + 1, exponent), pow(base, 2 * exponent)];
  }
  const fraction = /^(-?)\\frac\{(\d+)\}\{(\d+)\}$/u.exec(answer);
  if (fraction) {
    const sign = fraction[1] ? -1 : 1;
    const n = Number(fraction[2]);
    const d = Number(fraction[3]);
    return [frac(sign * (n + 1), d), frac(sign * n, d + 1), frac(sign * d, n), frac(sign * (n + 2), d + 1), frac(sign * n, 2 * d)];
  }
  const number = Number(answer);
  if (Number.isInteger(number)) return [String(number + 1), String(number - 1), String(number * 2), String(number + 2)];
  return [];
}

/** The answer first, then the first three candidates whose values differ from it and each other. */
export function choose(answer: string, candidates: string[]) {
  const values = [evaluate(answer)];
  const out = [answer];
  for (const candidate of [...candidates, ...nearby(answer)]) {
    if (out.length === 4) break;
    const value = evaluate(candidate);
    if (!Number.isFinite(value) || values.some((seen) => same(seen, value))) continue;
    values.push(value);
    out.push(candidate);
  }
  if (out.length < 4) throw new Error(`Not enough distractors for ${answer}`);
  return out;
}

export const generators: Generator[] = [
  {
    id: "g-power-value", topic: "powers", skill: "basic", level: 1,
    make(random) {
      const base = pick(random, [2, 3, 4, 5, 10]);
      const exponent = int(random, 2, ({ 2: 6, 3: 4, 4: 3, 5: 3, 10: 4 } as Record<number, number>)[base]);
      const value = base ** exponent;
      return {
        tex: `${pow(base, exponent)} = ?`,
        choices: choose(String(value), [String(base * exponent), String(base ** (exponent - 1)), String(exponent ** base),
          String(base ** (exponent + 1)), String((base + 1) ** exponent), String(value / 2)]),
        steps: [`${Array.from({ length: exponent }, () => base).join("\\cdot ")} = ${value}`],
      };
    },
  },
  {
    id: "g-product", topic: "powers", skill: "product", level: 1.8,
    make(random) {
      const base = pick(random, [2, 3, 5, 7]);
      const m = int(random, 2, 7);
      const n = int(random, 2, 7);
      return {
        tex: `${pow(base, m)}\\cdot ${pow(base, n)} = ?`,
        choices: choose(pow(base, m + n), [pow(base, m * n), pow(base * base, m + n), pow(base * base, m * n), pow(base, m + n + 1)]),
        steps: [`${pow(base, `${m}+${n}`)} = ${pow(base, m + n)}`],
      };
    },
  },
  {
    id: "g-quotient", topic: "powers", skill: "quotient", level: 2.4,
    make(random) {
      const base = pick(random, [2, 3, 5, 10]);
      const n = int(random, 2, 5);
      const m = n + int(random, 1, 6);
      return {
        tex: `\\frac{${pow(base, m)}}{${pow(base, n)}} = ?`,
        choices: choose(pow(base, m - n), [pow(base, m + n), pow(base, n - m), pow(base, m * n), "1", pow(1, m - n)]),
        steps: [`${pow(base, `${m}-${n}`)} = ${pow(base, m - n)}`],
      };
    },
  },
  {
    id: "g-power-of-power", topic: "powers", skill: "power", level: 3,
    make(random) {
      const base = pick(random, [2, 3, 5, 7]);
      const m = int(random, 2, 5);
      const n = int(random, 2, 4);
      return {
        tex: `\\left(${pow(base, m)}\\right)^{${n}} = ?`,
        choices: choose(pow(base, m * n), [pow(base, m + n), pow(base * n, m), pow(base, m ** n), pow(base ** n, m * n)]),
        steps: [`${pow(base, `${m}\\cdot ${n}`)} = ${pow(base, m * n)}`],
      };
    },
  },
  {
    id: "g-negative", topic: "powers", skill: "negative", level: 3.8,
    make(random) {
      const base = pick(random, [2, 3, 4, 5, 10]);
      const n = int(random, 1, base === 10 ? 3 : base === 2 ? 5 : 3);
      const value = base ** n;
      return {
        tex: `${pow(base, -n)} = ?`,
        choices: choose(frac(1, value), [String(-value), frac(-1, value), String(value), String(-base * n), frac(1, base * n)]),
        steps: [`\\frac{1}{${pow(base, n)}} = ${frac(1, value)}`],
      };
    },
  },
  {
    id: "g-negative-fraction", topic: "powers", skill: "negative", level: 4.6,
    make(random) {
      const [p, q] = pick(random, [[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [1, 4], [4, 5]] as const);
      const n = int(random, 1, 3);
      return {
        tex: `\\left(\\frac{${p}}{${q}}\\right)^{-${n}} = ?`,
        choices: choose(frac(q ** n, p ** n), [frac(p ** n, q ** n), frac(-(q ** n), p ** n), frac(-(p ** n), q ** n), frac(q * n, p), frac(p, q * n)]),
        steps: [`\\left(\\frac{${q}}{${p}}\\right)^{${n}} = ${frac(q ** n, p ** n)}`],
      };
    },
  },
  {
    id: "g-equation", topic: "powers", skill: "equation", level: 4.8,
    make(random) {
      const base = pick(random, [2, 3, 5]);
      const k = int(random, 2, base === 2 ? 7 : 4);
      const value = base ** k;
      const negative = random() < 0.4;
      return {
        tex: negative ? `${pow(base, "x")} = \\frac{1}{${value}}` : `${pow(base, "x")} = ${value}`,
        unknown: "x",
        verify: { solve: "x" },
        choices: choose(String(negative ? -k : k), [String(negative ? k : -k), String(negative ? -k - 1 : k + 1), String(negative ? 1 - k : k - 1), frac(1, k)]),
        steps: [`${negative ? `\\frac{1}{${value}} = ${pow(base, -k)}` : `${value} = ${pow(base, k)}`} \\;\\Rightarrow\\; x = ${negative ? -k : k}`],
      };
    },
  },
  {
    id: "g-fractional-exponent", topic: "powers", skill: "fractional", level: 6,
    make(random) {
      const [root, den, num] = pick(random, [[2, 2, 3], [3, 2, 3], [2, 3, 2], [3, 3, 2], [2, 4, 3], [2, 5, 2], [4, 2, 3], [5, 2, 3], [2, 3, 4], [5, 3, 2]] as const);
      const base = root ** den;
      const negative = random() < 0.3;
      const value = root ** num;
      return {
        tex: `${pow(base, `${negative ? "-" : ""}\\frac{${num}}{${den}}`)} = ?`,
        choices: choose(negative ? frac(1, value) : String(value), negative
          ? [String(-value), frac(-1, value), frac(den, base * num), frac(1, root)]
          : [frac(base * num, den), String(root * num), String(root ** (num + 1)), String(base ** num / den)]),
        steps: [`${negative ? "\\frac{1}{" : ""}\\left(\\sqrt[${den}]{${base}}\\right)^{${num}}${negative ? "}" : ""} = ${negative ? `\\frac{1}{${pow(root, num)}}` : pow(root, num)} = ${negative ? frac(1, value) : value}`],
      };
    },
  },
  {
    id: "g-common-base", topic: "powers", skill: "base", level: 6.4,
    make(random) {
      const a = int(random, 1, 5);
      const b = int(random, 1, 4);
      return {
        tex: `${pow(4, a)}\\cdot ${pow(8, b)} = ?`,
        choices: choose(pow(2, 2 * a + 3 * b), [pow(2, a + b), pow(32, a + b), pow(2, 6 * a * b), pow(12, a + b), pow(2, 5 * a * b)]),
        steps: [`${pow(2, 2 * a)}\\cdot ${pow(2, 3 * b)} = ${pow(2, 2 * a + 3 * b)}`],
      };
    },
  },
  {
    id: "g-sum-of-powers", topic: "powers", skill: "factor", level: 7,
    make(random) {
      const base = pick(random, [2, 3, 4]);
      const n = int(random, 5, 15);
      const terms = Array.from({ length: base }, () => pow(base, n)).join("+");
      return {
        tex: `${terms} = ?`,
        choices: choose(pow(base, n + 1), [pow(base, base * n), pow(base * base, n), pow(base, n * base + 1), pow(base * base, base * n), pow(base, 2 * n)]),
        steps: [`${base}\\cdot ${pow(base, n)} = ${pow(base, `1+${n}`)} = ${pow(base, n + 1)}`],
      };
    },
  },
  {
    id: "g-same-denominator", topic: "fractions", skill: "same", level: 1.2,
    make(random) {
      const d = pick(random, [5, 7, 8, 9, 11, 12]);
      const a = int(random, 1, d - 1);
      const b = int(random, 1, d - 1);
      const minus = a > b && random() < 0.5;
      const top = minus ? a - b : a + b;
      return {
        tex: `\\frac{${a}}{${d}}${minus ? "-" : "+"}\\frac{${b}}{${d}} = ?`,
        choices: choose(frac(top, d), [frac(top, 2 * d), frac(a * b, d), frac(top, d * d), frac(minus ? a + b : Math.abs(a - b), d), frac(top + 1, d)]),
        steps: [`\\frac{${a}${minus ? "-" : "+"}${b}}{${d}} = ${frac(top, d)}`],
      };
    },
  },
  {
    id: "g-multiply", topic: "fractions", skill: "multiply", level: 2,
    make(random) {
      const b = int(random, 2, 9);
      const d = int(random, 2, 9);
      const a = int(random, 1, b - 1);
      const c = int(random, 1, d - 1);
      return {
        tex: `\\frac{${a}}{${b}}\\cdot\\frac{${c}}{${d}} = ?`,
        choices: choose(frac(a * c, b * d), [frac(a + c, b + d), frac(a * d, b * c), frac(a * c, b + d), frac(a + c, b * d), frac(a * c + 1, b * d)]),
        steps: [`\\frac{${a}\\cdot ${c}}{${b}\\cdot ${d}} = ${frac(a * c, b * d)}`],
      };
    },
  },
  {
    id: "g-unit-fractions", topic: "fractions", skill: "common", level: 2.8,
    make(random) {
      const p = int(random, 2, 8);
      let q = int(random, 2, 9);
      if (q === p) q = p + 1;
      const minus = random() < 0.4;
      const [small, large] = p < q ? [p, q] : [q, p];
      const top = minus ? large - small : large + small;
      return {
        tex: minus ? `\\frac{1}{${small}}-\\frac{1}{${large}} = ?` : `\\frac{1}{${p}}+\\frac{1}{${q}} = ?`,
        choices: choose(frac(top, p * q), minus
          ? [frac(1, large - small), "0", frac(1, p * q), frac(large - small, p + q)]
          : [frac(2, p + q), frac(1, p + q), frac(2, p * q), frac(p + q, p + q + p * q)]),
        steps: [minus
          ? `\\frac{${large}}{${p * q}}-\\frac{${small}}{${p * q}} = ${frac(top, p * q)}`
          : `\\frac{${q}}{${p * q}}+\\frac{${p}}{${p * q}} = ${frac(top, p * q)}`],
      };
    },
  },
  {
    id: "g-add", topic: "fractions", skill: "common", level: 3.4,
    make(random) {
      const b = int(random, 2, 9);
      let d = int(random, 2, 12);
      if (d === b) d = b + 1;
      const a = int(random, 1, b - 1);
      const c = int(random, 1, d - 1);
      return {
        tex: `\\frac{${a}}{${b}}+\\frac{${c}}{${d}} = ?`,
        choices: choose(frac(a * d + c * b, b * d), [frac(a + c, b + d), frac(a + c, b * d), frac(a * d + c * b, b + d), frac(a * c, b * d)]),
        steps: [`\\frac{${a * d}}{${b * d}}+\\frac{${c * b}}{${b * d}} = ${frac(a * d + c * b, b * d)}`],
      };
    },
  },
  {
    id: "g-divide", topic: "fractions", skill: "divide", level: 3.6,
    make(random) {
      const b = int(random, 2, 9);
      const d = int(random, 2, 9);
      const a = int(random, 1, 9);
      const c = int(random, 1, 9);
      return {
        tex: `\\frac{${a}}{${b}}\\div\\frac{${c}}{${d}} = ?`,
        choices: choose(frac(a * d, b * c), [frac(a * c, b * d), frac(b * c, a * d), frac(a + d, b + c), frac(a * b, c * d)]),
        steps: [`\\frac{${a}}{${b}}\\cdot\\frac{${d}}{${c}} = ${frac(a * d, b * c)}`],
      };
    },
  },
  {
    id: "g-mixed", topic: "fractions", skill: "mixed", level: 4.2,
    make(random) {
      const d = int(random, 2, 6);
      const w = int(random, 1, 4);
      const n = int(random, 1, d - 1);
      const q = int(random, 2, 7);
      const p = int(random, 1, q - 1);
      const improper = w * d + n;
      return {
        tex: `\\mixed{${w}}{${n}}{${d}}\\cdot\\frac{${p}}{${q}} = ?`,
        choices: choose(frac(improper * p, d * q), [frac(w * p * d + n * q, q * d), frac(w * p * d * q + n * p * q, d * q * q), frac((w + n) * p, d * q), frac(improper * q, d * p)]),
        steps: [`\\frac{${improper}}{${d}}\\cdot\\frac{${p}}{${q}} = ${frac(improper * p, d * q)}`],
      };
    },
  },
  {
    id: "g-decimal-multiply", topic: "fractions", skill: "decimal", level: 4.4,
    make(random) {
      const a = int(random, 2, 9);
      const b = int(random, 2, 9);
      const p = int(random, 1, 2);
      const q = int(random, 1, 2);
      const product = a * b;
      return {
        tex: `${decimal(a, p)}\\cdot ${decimal(b, q)} = ?`,
        choices: choose(decimal(product, p + q), [decimal(product, p + q - 1), decimal(product, p + q + 1), decimal(a + b, Math.max(p, q)), decimal(product, p + q + 2)]),
        steps: [`${a}\\cdot ${b} = ${product} \\;\\Rightarrow\\; ${decimal(product, p + q)}`],
      };
    },
  },
  {
    id: "g-decimal-divide", topic: "fractions", skill: "decimal", level: 4.8,
    make(random) {
      const b = int(random, 2, 9);
      const quotient = int(random, 2, 9);
      const a = b * quotient;
      const p = int(random, 1, 2);
      const q = int(random, 1, 3);
      return {
        tex: `${decimal(a, p)}\\div ${decimal(b, q)} = ?`,
        choices: choose(decimal(quotient, p - q), [decimal(quotient, p - q + 1), decimal(quotient, p - q - 1), decimal(quotient, p - q + 2), decimal(quotient, p - q - 2)]),
        steps: [`\\frac{${decimal(a, p)}}{${decimal(b, q)}} = \\frac{${decimal(a, p - q)}}{${b}} = ${decimal(quotient, p - q)}`],
      };
    },
  },
  {
    id: "g-compare", topic: "fractions", skill: "order", level: 5.2,
    make(random) {
      const seen: number[] = [];
      const list: [number, number][] = [];
      while (list.length < 4) {
        const d = int(random, 3, 13);
        const n = int(random, Math.ceil(d * 0.4), Math.floor(d * 0.8));
        if (n < 1 || n >= d || gcd(n, d) !== 1) continue;
        const value = n / d;
        if (seen.some((other) => Math.abs(other - value) < 0.012)) continue;
        seen.push(value);
        list.push([n, d]);
      }
      const largest = random() < 0.5;
      list.sort((x, y) => largest ? y[0] / y[1] - x[0] / x[1] : x[0] / x[1] - y[0] / y[1]);
      return {
        ask: largest ? "איזה מהשברים הבאים הוא הגדול ביותר?" : "איזה מהשברים הבאים הוא הקטן ביותר?",
        verify: largest ? { max: true } : { min: true },
        choices: list.map(([n, d]) => `\\frac{${n}}{${d}}`),
        steps: [list.map(([n, d]) => `\\frac{${n}}{${d}} \\approx ${(n / d).toFixed(2)}`).join("\\quad ")],
      };
    },
  },
  {
    id: "g-complex", topic: "fractions", skill: "complex", level: 5.8,
    make(random) {
      const b = int(random, 2, 9);
      const d = int(random, 2, 9);
      const a = int(random, 1, 8);
      const c = int(random, 1, 8);
      return {
        tex: `\\dfrac{\\frac{${a}}{${b}}}{\\frac{${c}}{${d}}} = ?`,
        choices: choose(frac(a * d, b * c), [frac(a * c, b * d), frac(b * c, a * d), frac(a * b, c * d), frac(c * d, a * b)]),
        steps: [`\\frac{${a}}{${b}}\\cdot\\frac{${d}}{${c}} = ${frac(a * d, b * c)}`],
      };
    },
  },
];
