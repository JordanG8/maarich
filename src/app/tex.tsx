import katex from "katex";
import { Fragment } from "react";
import { macros } from "@/lib/math/macros";

const rendered = new Map<string, string>();

function html(tex: string, display: boolean) {
  const key = `${display ? "D" : "I"}${tex}`;
  let out = rendered.get(key);
  if (out === undefined) {
    out = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore", macros: { ...macros } });
    rendered.set(key, out);
  }
  return out;
}

/** TeX, always left to right. display renders it as a block, with full-size fractions. */
export function Tex({ tex, display = false, className }: { tex: string; display?: boolean; className?: string }) {
  return <span className={className ? `math ${className}` : "math"} dir="ltr" dangerouslySetInnerHTML={{ __html: html(tex, display) }} />;
}

/** Hebrew text with $…$ inline TeX. */
export function Rich({ text }: { text: string }) {
  return <>{text.split("$").map((part, index) => index % 2 ? <Tex key={index} tex={part} /> : <Fragment key={index}>{part}</Fragment>)}</>;
}

/** A choice: TeX in display style, or Hebrew text when it starts with "@". */
export function Choice({ value }: { value: string }) {
  return value.startsWith("@") ? <span>{value.slice(1)}</span> : <Tex tex={`\\displaystyle ${value}`} />;
}
