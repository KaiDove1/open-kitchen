"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  CAFE_SEND_DEFAULT_CHOICE,
  CAFE_SEND_PROBLEM_TEXT,
  CAFE_SEND_TEST_IDS,
  CAFE_SEND_TEXT,
  cafeBudgetText,
  cafeFocusMaxChars,
  cafeSendBody,
  cafeSendProblems,
  cafeSendRequestText,
  type CafeSendChoice,
  type CafeSendDialogProps,
  type CafeSendDraft,
  type CafeSendStatus,
} from "@/lib/contracts/cafeMenu";
import { OPS_LIMITS, SCOUT_REGIONS, type ScoutRegion } from "@/lib/contracts/ops";
import styles from "./CafeSendDialog.module.css";

const REGION_KEYS = Object.keys(SCOUT_REGIONS) as ScoutRegion[];

export default function CafeSendDialog({ label, initial, actions, onClose }: CafeSendDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [draft, setDraft] = useState<CafeSendDraft>(initial);
  const [choice, setChoice] = useState<CafeSendChoice>(CAFE_SEND_DEFAULT_CHOICE);
  const [status, setStatus] = useState<CafeSendStatus | null>(null);
  const [sending, setSending] = useState(false);
  const [queued, setQueued] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let cancelled = false;
    actions.loadStatus().then((res) => {
      if (cancelled) return;
      if ("busy" in res) setStatus({ busy: res.busy, remainingUsd: res.budget.remainingUsd });
      else setMessage(res.message);
    });
    return () => {
      cancelled = true;
    };
  }, [actions]);

  const problems = cafeSendProblems(draft, choice, status);
  const disabled = problems.length > 0 || sending || queued;
  const requestText = cafeSendRequestText(draft);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;
    setSending(true);
    setMessage(null);
    try {
      const res = await actions.start(cafeSendBody(draft, choice));
      if ("mission" in res) {
        setQueued(true);
        actions.openMission(res.mission.id);
        return;
      }
      setMessage(res.message);
    } catch {
      setMessage("Could not reach the server.");
    }
    setSending(false);
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      data-testid={CAFE_SEND_TEST_IDS.dialog}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={submit}>
        <h2 id={titleId} className={styles.title}>
          {draft.kind === "full" ? CAFE_SEND_TEXT.titleFull : CAFE_SEND_TEXT.titleRegion} ({label})
        </h2>

        {draft.kind === "full" ? (
          <>
            <label className={styles.label} htmlFor={`${titleId}-request`}>
              {CAFE_SEND_TEXT.requestLabel}
            </label>
            <input
              id={`${titleId}-request`}
              className={styles.input}
              type="text"
              autoFocus
              maxLength={OPS_LIMITS.requestMaxChars}
              value={draft.request}
              data-testid={CAFE_SEND_TEST_IDS.request}
              onChange={(e) => setDraft({ kind: "full", request: e.target.value })}
            />
            <p className={styles.note}>{CAFE_SEND_TEXT.fullNote}</p>
          </>
        ) : (
          <>
            <label className={styles.label} htmlFor={`${titleId}-region`}>
              {CAFE_SEND_TEXT.regionLabel}
            </label>
            <select
              id={`${titleId}-region`}
              className={styles.input}
              value={draft.region}
              data-testid={CAFE_SEND_TEST_IDS.region}
              onChange={(e) => setDraft({ ...draft, region: e.target.value as ScoutRegion })}
            >
              {REGION_KEYS.map((key) => (
                <option key={key} value={key}>
                  {SCOUT_REGIONS[key]}
                </option>
              ))}
            </select>
            <label className={styles.label} htmlFor={`${titleId}-focus`}>
              {CAFE_SEND_TEXT.focusLabel}
            </label>
            <input
              id={`${titleId}-focus`}
              className={styles.input}
              type="text"
              maxLength={cafeFocusMaxChars(draft.region)}
              value={draft.focus}
              data-testid={CAFE_SEND_TEST_IDS.focus}
              onChange={(e) => setDraft({ ...draft, focus: e.target.value })}
            />
            <p className={styles.note}>{CAFE_SEND_TEXT.regionNote(draft.region)}</p>
          </>
        )}

        <p className={styles.preview} data-testid={CAFE_SEND_TEST_IDS.preview}>
          {CAFE_SEND_TEXT.requestPreview} <span className={styles.previewText}>{requestText}</span>
        </p>

        <label className={styles.check}>
          <input
            type="checkbox"
            checked={choice.isDemo}
            data-testid={CAFE_SEND_TEST_IDS.demoRun}
            onChange={(e) => setChoice({ isDemo: e.target.checked, confirmSpend: false })}
          />
          {CAFE_SEND_TEXT.demoRun}
        </label>
        {!choice.isDemo && (
          <>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={choice.confirmSpend}
                data-testid={CAFE_SEND_TEST_IDS.confirmSpend}
                onChange={(e) => setChoice({ isDemo: false, confirmSpend: e.target.checked })}
              />
              {CAFE_SEND_TEXT.spends}
            </label>
            {status && (
              <p className={styles.note} data-testid={CAFE_SEND_TEST_IDS.budget}>
                {cafeBudgetText(status.remainingUsd)}
              </p>
            )}
          </>
        )}

        <p className={styles.note}>{CAFE_SEND_TEXT.approvalNote}</p>

        <div aria-live="polite">
          {problems.length > 0 && (
            <ul className={styles.problems} data-testid={CAFE_SEND_TEST_IDS.problems}>
              {problems.map((p) => (
                <li key={p}>{CAFE_SEND_PROBLEM_TEXT[p]}</li>
              ))}
            </ul>
          )}
        </div>

        {message && (
          <p role="alert" className={styles.error}>
            {message}
          </p>
        )}
        {queued && <p className={styles.note}>{CAFE_SEND_TEXT.workerReminder}</p>}

        <div className={styles.buttons}>
          <button
            type="submit"
            className={styles.button}
            disabled={disabled}
            data-testid={CAFE_SEND_TEST_IDS.send}
          >
            {sending ? CAFE_SEND_TEXT.sending : CAFE_SEND_TEXT.send}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            data-testid={CAFE_SEND_TEST_IDS.cancel}
            onClick={onClose}
          >
            {CAFE_SEND_TEXT.cancel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
