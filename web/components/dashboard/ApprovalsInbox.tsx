"use client";
import Link from "next/link";
import { useState } from "react";
import type {
  ApprovalDecision,
  ApprovalDecisionRequest,
  ApprovalView,
  CheckView,
  DraftView,
  Mission,
  OpsErrorResponse,
} from "@/lib/contracts/ops";
import {
  APPROVAL_CHECK_NOT_PASSED,
  APPROVAL_CONFIRM,
  APPROVAL_LIMITS,
  APPROVAL_NOTE,
  APPROVAL_TEXT_CHANGED,
  CHECK_VERDICT_LABELS,
} from "@/lib/contracts/ops";
import styles from "./dashboard.module.css";

export type InboxItem = {
  mission: Mission;
  approval: ApprovalView;
  draft: DraftView | null;
  check: CheckView | null;
};

const PREVIEW_CHARS = 240;

function InboxCard({ item, onDecided }: { item: InboxItem; onDecided: () => void }) {
  const { mission, approval, draft, check } = item;
  const [choice, setChoice] = useState<ApprovalDecision | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canApprove = approval.textMatches && approval.checkPassed;

  async function send(decision: ApprovalDecision) {
    setBusy(true);
    setError(null);
    const body: ApprovalDecisionRequest = { decision };
    if (note.trim() !== "") body.note = note.trim();
    try {
      const res = await fetch(`/api/ops/approvals/${encodeURIComponent(approval.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        onDecided();
      } else {
        const err = (await res.json().catch(() => null)) as Partial<OpsErrorResponse> | null;
        setError(err?.message ?? `The server answered ${res.status}.`);
        setChoice(null);
      }
    } catch {
      setError("Could not reach the server. Nothing was decided.");
    } finally {
      setBusy(false);
    }
  }

  const preview = draft ? (draft.text.length > PREVIEW_CHARS ? `${draft.text.slice(0, PREVIEW_CHARS).trimEnd()}...` : draft.text) : null;

  return (
    <li className={styles.inboxCard} data-testid="inbox-card">
      <div className={styles.inboxHead}>
        <Link href={`/ops/${mission.id}`} className={styles.inboxTitle}>
          {mission.title}
        </Link>
        {check && (
          <span className={styles.chip} data-type={check.passed ? "task_finished" : "error"}>
            {CHECK_VERDICT_LABELS[check.verdict]}
          </span>
        )}
      </div>
      <p className={styles.inboxSummary}>{approval.summary}</p>
      {preview && <blockquote className={styles.inboxQuote}>{preview}</blockquote>}

      {!approval.textMatches && (
        <p className={styles.inboxWarn} role="alert">
          {APPROVAL_TEXT_CHANGED}
        </p>
      )}
      {!approval.checkPassed && (
        <p className={styles.inboxWarn} role="alert">
          {APPROVAL_CHECK_NOT_PASSED}
        </p>
      )}

      {choice === null ? (
        <>
          <label className={styles.noteLabel}>
            <span>Note (optional)</span>
            <input
              className={styles.noteInput}
              type="text"
              value={note}
              maxLength={APPROVAL_LIMITS.noteMaxChars}
              onChange={(e) => setNote(e.target.value)}
              disabled={busy}
            />
          </label>
          <div className={styles.actions}>
            {canApprove && (
              <button type="button" className={`${styles.btn} ${styles.btnApprove}`} disabled={busy} onClick={() => setChoice("approve")} data-testid="inbox-approve">
                Approve
              </button>
            )}
            <button type="button" className={`${styles.btn} ${styles.btnReject}`} disabled={busy} onClick={() => setChoice("reject")} data-testid="inbox-reject">
              Reject
            </button>
            <Link href={`/ops/${mission.id}`} className={styles.btnGhost}>
              Read full draft
            </Link>
          </div>
        </>
      ) : (
        <div className={styles.confirmBox} role="group" aria-label="Confirm your decision">
          <p>{APPROVAL_CONFIRM[choice]}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.btn} ${choice === "approve" ? styles.btnApprove : styles.btnReject}`}
              disabled={busy}
              onClick={() => send(choice)}
              autoFocus
              data-testid="inbox-confirm"
            >
              {busy ? "Saving" : `Confirm ${choice}`}
            </button>
            <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => setChoice(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className={styles.inboxWarn} role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

export default function ApprovalsInbox({ items, onDecided }: { items: InboxItem[]; onDecided: () => void }) {
  if (items.length === 0) {
    return (
      <div className={styles.emptyState} data-testid="inbox-empty">
        <span className={styles.emptyTick} aria-hidden="true">
          ✓
        </span>
        <p>Nothing is waiting for you.</p>
      </div>
    );
  }
  return (
    <>
      <p className={styles.inboxNote}>{APPROVAL_NOTE}</p>
      <ul className={styles.inbox}>
        {items.map((item) => (
          <InboxCard key={item.approval.id} item={item} onDecided={onDecided} />
        ))}
      </ul>
    </>
  );
}
