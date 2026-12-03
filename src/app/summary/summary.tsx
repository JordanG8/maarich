"use client";

import Link from "next/link";
import { skills, topicNames } from "@/lib/bank/skills";
import type { SkillId, Topic } from "@/lib/bank/types";
import { formatLevel, useSave, type SessionRecord } from "@/lib/save";
import { Tex } from "../tex";
import ui from "../ui.module.css";
import styles from "./summary.module.css";

function duration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor(ms / 1000) % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** The level after each answer: one topic's, or the mean of both when the session mixed them. */
function trajectory(session: SessionRecord, topics: Topic[]) {
  const running = { ...session.startLevel };
  const value = () => topics.length === 1 ? running[topics[0]] : (running.powers + running.fractions) / 2;
  const points = [value()];
  for (const answer of session.answers) {
    running[answer.topic] = answer.after;
    points.push(value());
  }
  return points;
}

function Chart({ points }: { points: number[] }) {
  const width = 300;
  const height = 120;
  const low = Math.max(1, Math.floor(Math.min(...points) - 0.5));
  const high = Math.min(10, Math.ceil(Math.max(...points) + 0.5));
  const x = (index: number) => 6 + (index / Math.max(1, points.length - 1)) * (width - 12);
  const y = (level: number) => height - 8 - ((level - low) / Math.max(0.5, high - low)) * (height - 16);
  const line = points.map((level, index) => `${x(index).toFixed(1)},${y(level).toFixed(1)}`).join(" ");
  const last = points.at(-1)!;
  return (
    <figure className={`${ui.card} ${styles.chart}`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label={`הרמה התחילה ב־${formatLevel(points[0])} והגיעה ל־${formatLevel(last)} אחרי ${points.length - 1} שאלות`}>
        {[low, (low + high) / 2, high].map((level) => <line key={level} x1="0" x2={width} y1={y(level)} y2={y(level)} />)}
        <polyline points={line} />
        <circle cx={x(points.length - 1)} cy={y(last)} r="4.5" />
      </svg>
      <figcaption><span>שאלה {points.length - 1}</span><span>התחלה</span></figcaption>
    </figure>
  );
}

export function Summary() {
  const save = useSave();
  if (!save) return <main className={ui.screen} />;
  const session = save.last;
  if (!session || !session.answers.length) {
    return (
      <main className={`${ui.screen} ${styles.empty}`}>
        <h1>עוד אין סשן לסכם</h1>
        <p>אחרי כמה שאלות יופיע כאן סיכום.</p>
        <Link href="/play" className={ui.primary}>להתחיל</Link>
      </main>
    );
  }

  const answers = session.answers;
  const right = answers.filter((answer) => answer.correct).length;
  const topics = (["powers", "fractions"] as const).filter((topic) => answers.some((answer) => answer.topic === topic));
  const points = trajectory(session, topics);
  const start = points[0];
  const end = points.at(-1)!;
  const wrongBySkill = new Map<SkillId, number>();
  for (const answer of answers) if (!answer.correct) wrongBySkill.set(answer.skill, (wrongBySkill.get(answer.skill) ?? 0) + 1);
  const review = [...wrongBySkill.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <main className={`${ui.screen} ${styles.shell}`}>
      <header className={styles.header}>
        <p className={ui.label}>סיכום הסשן · <bdi dir="ltr">{duration(session.ended - session.started)}</bdi></p>
        <h1>{end > start + 0.05 ? "עלית לרמה" : "הרמה שלך"} <bdi dir="ltr">{formatLevel(end)}</bdi></h1>
      </header>

      <dl className={styles.tiles}>
        <div className={ui.card}><dt>שאלות</dt><dd>{answers.length}</dd></div>
        <div className={ui.card}><dt>דיוק</dt><dd><bdi dir="ltr">{Math.round(right / answers.length * 100)}%</bdi></dd></div>
        <div className={ui.card}><dt>רצף שיא</dt><dd>{session.best}</dd></div>
      </dl>

      {answers.length > 1 && <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2>הרמה לאורך הסשן</h2>
          <span><bdi dir="ltr">{formatLevel(start)} → {formatLevel(end)}</bdi></span>
        </div>
        <Chart points={points} />
      </section>}

      <section className={styles.section}>
        <h2>לפי נושא</h2>
        {topics.map((topic) => {
          const mine = answers.filter((answer) => answer.topic === topic);
          const share = mine.filter((answer) => answer.correct).length / mine.length;
          return (
            <div key={topic} className={styles.topic}>
              <div><span>{topicNames[topic]} · {mine.length} שאלות</span><bdi dir="ltr">{Math.round(share * 100)}%</bdi></div>
              <span className={styles.bar}><span style={{ width: `${share * 100}%` }} /></span>
            </div>
          );
        })}
      </section>

      {review.length > 0 && <section className={styles.section}>
        <h2>כדאי לחזור על</h2>
        <ul className={styles.review}>
          {review.map(([id, count]) => (
            <li key={id} className={ui.card}>
              <div><span>{skills[id].name}</span><span className={styles.count}>{count === 1 ? "טעות אחת" : `${count} טעויות`}</span></div>
              <Tex tex={skills[id].rule} className={styles.rule} />
            </li>
          ))}
        </ul>
      </section>}

      <div className={styles.spacer} />
      <div className={styles.actions}>
        <Link href="/play" className={ui.primary}>עוד סיבוב</Link>
        <Link href="/" className={ui.outline}>לדף הבית</Link>
      </div>
    </main>
  );
}
