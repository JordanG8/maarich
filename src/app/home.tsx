"use client";

import Link from "next/link";
import { useRef } from "react";
import { topicNames } from "@/lib/bank/skills";
import type { TopicChoice } from "@/lib/bank/types";
import { formatLevel, levelFor, today, useSave, writeSave, type Save } from "@/lib/save";
import { Icon } from "./icons";
import { Settings } from "./settings";
import styles from "./home.module.css";
import ui from "./ui.module.css";

const topics: { id: TopicChoice; label: string }[] = [
  { id: "all", label: "הכול" },
  { id: "powers", label: "חזקות" },
  { id: "fractions", label: "שברים" },
];

const recentCount = 20;

function Flow({ save }: { save: Save }) {
  const recent = save.history.filter((answer) => save.topic === "all" || answer.topic === save.topic).slice(-recentCount);
  const right = recent.filter((answer) => answer.correct).length;
  const share = recent.length ? right / recent.length : 0;
  const enough = recent.length >= 5;
  return (
    <section className={`${ui.card} ${styles.flow}`} aria-labelledby="flow-title">
      <div className={styles.flowHead}>
        <h2 id="flow-title">אזור הזרימה</h2>
        {enough && <bdi dir="ltr" className={styles.flowValue}>{Math.round(share * 100)}%</bdi>}
      </div>
      <div className={styles.track} aria-hidden="true">
        <span className={styles.band} />
        {enough && <span className={styles.marker} style={{ insetInlineStart: `${share * 100}%` }} />}
      </div>
      <div className={styles.scale}><span>קשה מדי</span><bdi dir="ltr" className={styles.zone}>60%–80%</bdi><span>קל מדי</span></div>
      <p className={styles.note}>
        {enough ? `${right} נכונות מתוך ${recent.length} השאלות האחרונות` : "אחרי כמה שאלות יופיע כאן כמה אתה בזרימה."}
      </p>
    </section>
  );
}

export function Home() {
  const save = useSave();
  const settings = useRef<HTMLDialogElement>(null);
  const level = save ? levelFor(save, save.topic) : 1;
  const total = save ? save.answered.powers + save.answered.fractions : 0;

  function choose(topic: TopicChoice) {
    if (save) writeSave({ ...save, topic });
  }

  return (
    <main className={ui.screen}>
      <header className={styles.header}>
        <h1 className={styles.mark}>מעריך<span dir="ltr" aria-hidden="true">n</span></h1>
        <button type="button" className={ui.iconButton} aria-label="הגדרות" onClick={() => settings.current?.showModal()}>
          <Icon name="settings" stroke={1.8} />
        </button>
      </header>

      <section className={styles.level} aria-label="הרמה שלך">
        <p className={ui.label}>הרמה שלך</p>
        <div className={styles.levelRow}>
          <bdi dir="ltr" className={styles.levelValue}>{save ? formatLevel(level) : "—"}</bdi>
          <span className={styles.levelOf}>מתוך 10</span>
        </div>
        <div className={styles.ladder} aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <span key={index} data-fill={index + 1 <= Math.floor(level) ? "full" : index < level ? "part" : undefined} />
          ))}
        </div>
        {save && save.topic === "all" && total > 0 && <p className={styles.split}>
          {topicNames.powers} <bdi dir="ltr">{formatLevel(save.level.powers)}</bdi> · {topicNames.fractions} <bdi dir="ltr">{formatLevel(save.level.fractions)}</bdi>
        </p>}
        <p className={styles.lede}>הקושי עולה כשאתה צודק ויורד כשאתה טועה, עד שאתה מצליח בערך ב־70% מהשאלות.</p>
      </section>

      {save && <Flow save={save} />}

      <section className={styles.topics} aria-labelledby="topics-title">
        <p id="topics-title" className={ui.label}>מה לתרגל</p>
        <div className={styles.segments}>
          {topics.map((topic) => (
            <button key={topic.id} type="button" aria-pressed={save?.topic === topic.id} onClick={() => choose(topic.id)}>{topic.label}</button>
          ))}
        </div>
      </section>

      <dl className={styles.stats}>
        <div><dt>רצף שיא</dt><dd>{save?.best ?? 0}</dd></div>
        <div><dt>היום</dt><dd>{save?.days[today()] ?? 0}</dd></div>
        <div><dt>בסך הכול</dt><dd>{total}</dd></div>
      </dl>

      <div className={styles.spacer} />

      <div className={styles.actions}>
        <Link href="/play" className={ui.primary}>{total ? "להמשיך לתרגל" : "להתחיל"}<Icon name="next" stroke={2.2} /></Link>
        {save?.last && <Link href="/summary" className={ui.quiet}>הסשן האחרון</Link>}
      </div>

      <Settings dialog={settings} />
    </main>
  );
}
