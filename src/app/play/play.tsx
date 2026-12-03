"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { skills, topicNames } from "@/lib/bank/skills";
import type { Item, TopicChoice } from "@/lib/bank/types";
import { applyAnswer, arrange, pickNext, type Answer } from "@/lib/engine";
import { formatLevel, readSave, today, useSave, writeSave, type Save } from "@/lib/save";
import { feel } from "../feel";
import { Icon } from "../icons";
import { useMounted } from "../mounted";
import { Choice, Rich, Tex } from "../tex";
import ui from "../ui.module.css";
import styles from "./play.module.css";

type Current = { item: Item; order: number[]; shownAt: number };
type Result = {
  /** The original index picked; null when the learner asked for the solution. */
  picked: number | null;
  correct: boolean;
  before: number;
  after: number;
  combo: number;
  brokenAt: number;
  milestone: boolean;
};

/** "… = ?" with the question mark spaced like a value and dimmed. */
const asked = (tex: string) => tex.replace(/=\s*\?\s*$/u, "= \\textcolor{#8c877c}{?}");

const isMilestone = (combo: number) => combo === 10 || combo === 25 || (combo >= 50 && combo % 25 === 0);

function clock(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

let seed = 0;
function present(save: Save, topic: TopicChoice): Current {
  seed = Math.max(seed + 1, Date.now());
  const item = pickNext(save, topic, Math.random, seed);
  return { item, order: arrange(item, Math.random), shownAt: performance.now() };
}

export function Play() {
  const mounted = useMounted();
  return mounted ? <Game /> : <main className={ui.screen}><p role="status" className={styles.loading}>טוען…</p></main>;
}

function Game() {
  const router = useRouter();
  const save = useSave() ?? readSave();
  const [session] = useState(() => {
    const start = readSave();
    return { started: Date.now(), startLevel: { ...start.level }, topic: start.topic };
  });
  const [current, setCurrent] = useState<Current>(() => present(readSave(), session.topic));
  const [result, setResult] = useState<Result | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [combo, setCombo] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const { item, order } = current;
  const skill = skills[item.skill];

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const answer = useCallback((picked: number | null) => {
    if (result) return;
    const ms = Math.round(performance.now() - current.shownAt);
    const correct = picked === 0;
    const before = readSave();
    const { progress, answer: record } = applyAnswer(before, current.item, correct, ms, Date.now());
    const nextCombo = correct ? combo + 1 : 0;
    const all = [...answers, record];
    const best = sessionBest(all);
    const day = today();
    writeSave({
      ...progress,
      best: Math.max(before.best, nextCombo),
      days: { ...before.days, [day]: (before.days[day] ?? 0) + 1 },
      last: { started: session.started, ended: Date.now(), answers: all, best, startLevel: session.startLevel },
    });
    const milestone = correct && isMilestone(nextCombo);
    feel(!correct ? "wrong" : milestone ? "milestone" : "correct", { step: nextCombo, gesture: true });
    setAnswers(all);
    setCombo(nextCombo);
    setResult({ picked, correct, before: record.before, after: record.after, combo: nextCombo, brokenAt: combo, milestone });
  }, [result, current, combo, answers, session]);

  const next = useCallback(() => {
    setCurrent(present(readSave(), session.topic));
    setResult(null);
    window.scrollTo({ top: 0 });
  }, [session.topic]);

  // Keys 1–4 answer, as the choices are numbered.
  useEffect(() => {
    if (result) return;
    function key(event: KeyboardEvent) {
      const position = Number(event.key) - 1;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !(position >= 0 && position < 4)) return;
      event.preventDefault();
      answer(order[position]);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [result, order, answer]);

  function end() {
    router.push(answers.length ? "/summary" : "/");
  }

  const right = answers.filter((entry) => entry.correct).length;
  const level = result ? result.after : save.level[item.topic];
  const moved = result ? (result.after > result.before + 0.005 ? "up" : result.after < result.before - 0.005 ? "down" : undefined) : undefined;
  const recent = save.history.slice(-12);
  const verdict = !result ? undefined : result.correct ? "right" : "wrong";

  return (
    <main className={`${ui.screen} ${styles.shell}`}>
      <header className={styles.top}>
        <button type="button" className={ui.iconButton} aria-label="סיום הסשן" onClick={end}><Icon name="close" size={18} /></button>
        <dl className={styles.stats} aria-label="נתוני הסשן">
          <div><dt>זמן</dt><dd dir="ltr">{clock(now - session.started)}</dd></div>
          <div><dt>רמה</dt><dd dir="ltr" className={styles.level} data-move={moved}>{formatLevel(level)}</dd></div>
          <div><dt>דיוק</dt><dd dir="ltr">{answers.length ? `${Math.round(right / answers.length * 100)}%` : "—"}</dd></div>
          <div><dt>רצף</dt><dd dir="ltr">{combo}</dd></div>
        </dl>
      </header>

      <div className={styles.recent}>
        <span>12 האחרונות</span>
        <div className={styles.dots} aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => {
            const entry = recent[index];
            return <span key={index} data-state={!entry ? undefined : entry.correct ? "right" : "wrong"} />;
          })}
        </div>
      </div>

      <section key={item.id} className={styles.card} data-verdict={verdict}>
        <div className={styles.cardHead}>
          <span className={styles.chip}>{topicNames[item.topic]} · {skill.name}</span>
          <span className={styles.difficulty}>קושי <bdi dir="ltr">{item.level.toFixed(1)}</bdi></span>
        </div>
        <div className={styles.question}>
          {item.ask && <p className={styles.ask}><Rich text={item.ask} /></p>}
          {item.tex && <Tex tex={asked(item.tex)} display className={styles.expression} />}
          {item.unknown && <Tex tex={asked(`${item.unknown} = ?`)} display className={styles.unknown} />}
        </div>
        <div aria-live="polite">
          {result && <div className={styles.explain}>
            <div className={styles.verdictRow}>
              <span className={styles.verdict}>
                {result.milestone ? `${result.combo} ברצף` : result.correct ? "נכון" : result.picked === null ? "הנה הפתרון" : "לא הפעם"}
              </span>
              <span className={styles.change}>
                {!result.correct && result.brokenAt >= 3 ? `הרצף נעצר ב־${result.brokenAt} · ` : ""}
                רמה <bdi dir="ltr">{formatLevel(result.before)} → {formatLevel(result.after)}</bdi>
              </span>
            </div>
            <Tex tex={skill.rule} display className={styles.rule} />
            <p className={styles.tip}><Rich text={skill.tip} /></p>
            <div className={styles.steps}>
              {item.steps.map((step, index) => <Tex key={index} tex={step} display />)}
            </div>
          </div>}
        </div>
      </section>

      <div className={styles.choices} role="group" aria-label="תשובות">
        {order.map((original, position) => {
          const state = !result ? undefined : original === 0 ? "right" : original === result.picked ? "wrong" : "other";
          return (
            <button key={`${item.id}-${original}`} type="button" className={styles.choice} data-state={state}
              aria-disabled={result ? true : undefined} onClick={() => answer(original)}>
              <span className={styles.number}>({position + 1})</span>
              <span className={styles.value}><Choice value={item.choices[original]} /></span>
              <span className={styles.mark}>
                {state === "right" && <><Icon name="check" size={22} stroke={2.6} /><span className="visually-hidden">התשובה הנכונה</span></>}
                {state === "wrong" && <><Icon name="close" size={20} stroke={2.6} /><span className="visually-hidden">התשובה שבחרת</span></>}
              </span>
            </button>
          );
        })}
      </div>

      <footer className={styles.footer}>
        {result
          ? <ContinueDisk key={item.id} tone={result.correct ? "right" : "wrong"} loadMs={result.correct ? 550 : 1000} onContinue={next} />
          : <button type="button" className={ui.quiet} onClick={() => answer(null)}>דילוג · הצגת הפתרון</button>}
      </footer>
    </main>
  );
}

function sessionBest(answers: Answer[]) {
  let best = 0;
  let run = 0;
  for (const answer of answers) {
    run = answer.correct ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** The ring fills while the verdict is read; then a tap, Enter or Space moves on. */
function ContinueDisk({ tone, loadMs, onContinue }: { tone: "right" | "wrong"; loadMs: number; onContinue: () => void }) {
  const [ready, setReady] = useState(false);
  const used = useRef(false);
  const go = useRef(onContinue);
  useEffect(() => { go.current = onContinue; }, [onContinue]);

  useEffect(() => {
    const quiet = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setReady(true), quiet ? Math.min(loadMs, 300) : loadMs);
    return () => window.clearTimeout(timer);
  }, [loadMs]);

  const proceed = useCallback(() => {
    if (used.current) return;
    used.current = true;
    feel("next", { gesture: true });
    go.current();
  }, []);

  useEffect(() => {
    if (!ready) return;
    function key(event: KeyboardEvent) {
      if ((event.key !== "Enter" && event.key !== " ") || event.repeat) return;
      event.preventDefault();
      proceed();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ready, proceed]);

  return (
    <div className={styles.continue} data-tone={tone} data-ready={ready || undefined} style={{ "--load": `${loadMs}ms` } as CSSProperties}>
      <button type="button" className={styles.disk} aria-label="לשאלה הבאה" disabled={!ready} onClick={proceed}>
        <svg className={styles.ring} viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="47" pathLength="100" />
          <circle cx="50" cy="50" r="47" pathLength="100" />
        </svg>
        <Icon name="next" size={26} stroke={2.4} />
      </button>
      <span className={styles.continueLabel}>לשאלה הבאה</span>
    </div>
  );
}
