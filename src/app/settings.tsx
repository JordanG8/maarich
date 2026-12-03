"use client";

import { useState, type RefObject } from "react";
import { resetSave } from "@/lib/save";
import { feelEnabled, setFeelEnabled, type FeelSetting } from "./feel";
import { Icon } from "./icons";
import { useMounted } from "./mounted";
import styles from "./settings.module.css";
import ui from "./ui.module.css";

function Toggle({ setting, label }: { setting: FeelSetting; label: string }) {
  const mounted = useMounted();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const on = chosen ?? (mounted ? feelEnabled(setting) : true);
  return (
    <label className={styles.row}>
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(event) => { setFeelEnabled(setting, event.target.checked); setChosen(event.target.checked); }} />
    </label>
  );
}

export function Settings({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const [confirming, setConfirming] = useState(false);
  const close = () => { setConfirming(false); dialog.current?.close(); };
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="settings-title" onClose={() => setConfirming(false)}
      onClick={(event) => { if (event.target === dialog.current) close(); }}>
      <div className={styles.sheet}>
        <div className={styles.head}>
          <h2 id="settings-title">הגדרות</h2>
          <button type="button" className={ui.iconButton} aria-label="סגירה" onClick={close}><Icon name="close" size={18} /></button>
        </div>
        <Toggle setting="sound" label="צלילים" />
        <Toggle setting="haptics" label="רטט" />
        <div className={styles.reset}>
          {confirming ? <>
            <p>למחוק את כל ההתקדמות במכשיר הזה? הרמה תחזור ל־1.</p>
            <div className={styles.confirm}>
              <button type="button" className={styles.danger} onClick={() => { resetSave(); close(); }}>למחוק</button>
              <button type="button" className={ui.quiet} onClick={() => setConfirming(false)}>ביטול</button>
            </div>
          </> : <button type="button" className={ui.quiet} onClick={() => setConfirming(true)}>איפוס ההתקדמות</button>}
        </div>
        <p className={styles.about}>ההתקדמות נשמרת רק בדפדפן הזה. השאלות כתובות במבנה של הפרק הכמותי, וכל תשובה נבדקת אוטומטית.</p>
      </div>
    </dialog>
  );
}
