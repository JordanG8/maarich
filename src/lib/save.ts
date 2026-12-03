"use client";

import { useSyncExternalStore } from "react";
import type { Topic, TopicChoice } from "./bank/types";
import { historyLimit, startLevel, type Answer, type Progress } from "./engine";

// Everything is kept on this device, in localStorage. There are no accounts.

export type SessionRecord = {
  started: number;
  ended: number;
  answers: Answer[];
  best: number;
  startLevel: Record<Topic, number>;
};

export type Save = Progress & {
  v: 1;
  best: number;
  days: Record<string, number>;
  topic: TopicChoice;
  last?: SessionRecord;
};

const key = "maarich:v1";
const changed = "maarich:save";

export const emptySave = (): Save => ({
  v: 1,
  level: { powers: startLevel, fractions: startLevel },
  answered: { powers: 0, fractions: 0 },
  history: [],
  seen: {},
  best: 0,
  days: {},
  topic: "all",
});

function parse(raw: string | null): Save {
  if (!raw) return emptySave();
  try {
    const value = JSON.parse(raw) as Partial<Save>;
    if (value.v !== 1) return emptySave();
    const base = emptySave();
    return {
      ...base, ...value,
      level: { ...base.level, ...value.level },
      answered: { ...base.answered, ...value.answered },
      history: (value.history ?? []).slice(-historyLimit),
    };
  } catch {
    return emptySave();
  }
}

let raw: string | null | undefined;
let cached: Save = emptySave();

export function readSave(): Save {
  let current: string | null = null;
  try { current = localStorage.getItem(key); } catch { /* Storage blocked: play without saving. */ }
  if (current !== raw) {
    raw = current;
    cached = parse(current);
  }
  return cached;
}

export function writeSave(next: Save) {
  cached = next;
  try {
    raw = JSON.stringify(next);
    localStorage.setItem(key, raw);
  } catch { /* Private mode or full storage: keep it in memory. */ }
  window.dispatchEvent(new Event(changed));
}

export function resetSave() {
  try { localStorage.removeItem(key); } catch { /* Nothing stored. */ }
  raw = undefined;
  window.dispatchEvent(new Event(changed));
}

function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(changed, callback);
    window.removeEventListener("storage", callback);
  };
}

/** The save, or null while rendering on the server. */
export function useSave(): Save | null {
  return useSyncExternalStore(subscribe, readSave, () => null);
}

export const today = (at = Date.now()) => {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export const formatLevel = (level: number) => level.toFixed(1);

/** The overall level for a topic choice: one topic's, or the mean of both. */
export function levelFor(save: Save, choice: TopicChoice) {
  return choice === "all" ? (save.level.powers + save.level.fractions) / 2 : save.level[choice];
}
