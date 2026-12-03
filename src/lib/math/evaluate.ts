// A numeric evaluator for the small TeX dialect the question bank is written in. The app only
// renders TeX; this exists so tests can prove every answer key and every distractor.
//
// Supported: numbers and decimals, single-letter variables, + - · × ÷ /, implicit multiplication,
// ^{…}, \frac \dfrac \tfrac, \sqrt{…}, \sqrt[n]{…}, \mixed{w}{n}{d}, ( ) and \left( \right).
// \text{…} and "@" text evaluate to NaN.

type Token =
  | { kind: "num"; value: number }
  | { kind: "var"; name: string }
  | { kind: "cmd"; name: string }
  | { kind: "sym"; text: string };

export type Env = Record<string, number>;

const ignored = new Set([",", ";", "!", ":", " ", "quad", "qquad", "left", "right", "displaystyle", "textstyle"]);
const atomCommands = new Set(["frac", "dfrac", "tfrac", "sqrt", "mixed", "text"]);

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (/\s/u.test(char)) { i++; continue; }
    if (char === "\\") {
      const match = /^\\([a-zA-Z]+|.)/u.exec(source.slice(i));
      if (!match) throw new Error(`Bad command at ${i} in ${source}`);
      i += match[0].length;
      if (ignored.has(match[1])) continue;
      tokens.push({ kind: "cmd", name: match[1] });
      continue;
    }
    const previous = tokens.at(-1);
    if (/\d/u.test(char) && previous?.kind === "sym" && previous.text === "^") {
      // x^2 without braces raises to one digit, as TeX does.
      tokens.push({ kind: "num", value: Number(char) });
      i++;
      continue;
    }
    const number = /^(\d+(\.\d+)?|\.\d+)/u.exec(source.slice(i));
    if (number) {
      tokens.push({ kind: "num", value: Number(number[0]) });
      i += number[0].length;
      continue;
    }
    if (/[a-zA-Z]/u.test(char)) { tokens.push({ kind: "var", name: char }); i++; continue; }
    if (char === "−") { tokens.push({ kind: "sym", text: "-" }); i++; continue; }
    tokens.push({ kind: "sym", text: char });
    i++;
  }
  return tokens;
}

class Parser {
  private at = 0;
  constructor(private readonly tokens: Token[], private readonly env: Env) {}

  parse() {
    const value = this.expression();
    if (this.at < this.tokens.length) throw new Error(`Unexpected ${JSON.stringify(this.tokens[this.at])}`);
    return value;
  }

  private peek() { return this.tokens[this.at]; }
  private isSym(text: string) { const token = this.peek(); return token?.kind === "sym" && token.text === text; }
  private isCmd(...names: string[]) { const token = this.peek(); return token?.kind === "cmd" && names.includes(token.name); }

  private expect(text: string) {
    if (!this.isSym(text)) throw new Error(`Expected ${text} at token ${this.at}`);
    this.at++;
  }

  private expression(): number {
    let value = this.term();
    while (this.isSym("+") || this.isSym("-")) {
      const plus = this.isSym("+");
      this.at++;
      const right = this.term();
      value = plus ? value + right : value - right;
    }
    return value;
  }

  private startsAtom() {
    const token = this.peek();
    if (!token) return false;
    if (token.kind === "num" || token.kind === "var") return true;
    if (token.kind === "sym") return token.text === "(" || token.text === "{";
    return token.kind === "cmd" && atomCommands.has(token.name);
  }

  private term(): number {
    let value = this.unary();
    for (;;) {
      if (this.isSym("*") || this.isCmd("cdot", "times")) { this.at++; value *= this.unary(); }
      else if (this.isSym("/") || this.isCmd("div")) { this.at++; value /= this.unary(); }
      else if (this.startsAtom()) value *= this.power();
      else return value;
    }
  }

  private unary(): number {
    if (this.isSym("-")) { this.at++; return -this.unary(); }
    if (this.isSym("+")) { this.at++; return this.unary(); }
    return this.power();
  }

  private power(): number {
    const base = this.atom();
    if (!this.isSym("^")) return base;
    this.at++;
    const exponent = this.isSym("{") ? this.group() : this.atom();
    return base ** exponent;
  }

  private group(): number {
    this.expect("{");
    const value = this.expression();
    this.expect("}");
    return value;
  }

  private skipGroup() {
    this.expect("{");
    let depth = 1;
    while (depth > 0) {
      const token = this.tokens[this.at++];
      if (!token) throw new Error("Unclosed group");
      if (token.kind === "sym" && token.text === "{") depth++;
      if (token.kind === "sym" && token.text === "}") depth--;
    }
  }

  private atom(): number {
    const token = this.tokens[this.at];
    if (!token) throw new Error("Unexpected end");
    if (token.kind === "num") { this.at++; return token.value; }
    if (token.kind === "var") {
      this.at++;
      const value = this.env[token.name];
      if (value === undefined) throw new Error(`No value for ${token.name}`);
      return value;
    }
    if (token.kind === "sym") {
      if (token.text === "(") { this.at++; const value = this.expression(); this.expect(")"); return value; }
      if (token.text === "{") return this.group();
      throw new Error(`Unexpected ${token.text}`);
    }
    this.at++;
    switch (token.name) {
      case "frac": case "dfrac": case "tfrac": {
        const numerator = this.group();
        return numerator / this.group();
      }
      case "sqrt": {
        if (this.isSym("[")) {
          this.at++;
          const index = this.expression();
          this.expect("]");
          const radicand = this.group();
          return radicand < 0 && index % 2 === 1 ? -((-radicand) ** (1 / index)) : radicand ** (1 / index);
        }
        return Math.sqrt(this.group());
      }
      case "mixed": {
        const whole = this.group();
        const numerator = this.group();
        const denominator = this.group();
        return Math.sign(whole || 1) * (Math.abs(whole) + numerator / denominator);
      }
      case "text": this.skipGroup(); return Number.NaN;
      default: throw new Error(`Cannot evaluate \\${token.name}`);
    }
  }
}

/** Splits at top-level "=" signs. "a = ?" gives ["a", "?"]. */
export function sides(source: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === "{" || char === "(") depth++;
    if (char === "}" || char === ")") depth--;
    if (char === "=" && depth === 0) { parts.push(source.slice(start, i)); start = i + 1; }
  }
  parts.push(source.slice(start));
  return parts.map((part) => part.trim());
}

export function evaluate(source: string, env: Env = {}): number {
  if (source.startsWith("@")) return Number.NaN;
  return new Parser(tokenize(source), env).parse();
}

export function variables(source: string): string[] {
  if (source.startsWith("@")) return [];
  return [...new Set(tokenize(source).flatMap((token) => token.kind === "var" ? [token.name] : []))];
}

export function same(a: number, b: number) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}
