"use client";
// The owner's decision on a checked draft. Approving sends nothing: Kai copies the text into the organiser's form himself.
// Two steps: choose Approve or Reject, then Confirm. The note and the summary are plain text.
import { useId, useRef, useState } from "react";
import type {
  ApprovalDecision,
  ApprovalDecisionRequest,
  ApprovalDecisionResponse,
  ApprovalView,
  DraftView,
  MissionStatus,
  OpsErrorResponse,
} from "@/lib/contracts/ops";
import {
  APPROVAL_CHECK_NOT_PASSED,
  APPROVAL_CONFIRM,
  APPROVAL_COPY_LABEL,
  APPROVAL_LIMITS,
  APPROVAL_NOTE,
  APPROVAL_TEXT_CHANGED,
  opsAgentLabel,
} from "@/lib/contracts/ops";
import { approvalStatusColor } from "@/lib/theme";
import styles from "./ApprovalPanel.module.css";

export default function ApprovalPanel({
  approval,
  draft,
  onDecided,
}: {
  approval: ApprovalView;
  draft: DraftView | null;
  onDecided: (approval: ApprovalView, missionStatus: MissionStatus) => void;
}) {
  const [choice, setChoice] = useState<ApprovalDecision | null>(null);
  const [note, setNote] = useState("");
  const [returnTo, setReturnTo] = useState<ApprovalDecision | null>(null);
  const confirmTextId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The copy message belongs to one draft; a different draft shows none.
  const [copyState, setCopyState] = useState<{ draftId: string; message: string } | null>(null);
  const copy = copyState && copyState.draftId === draft?.id ? copyState.message : null;
  const statusRef = useRef<HTMLParagraphElement>(null);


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
        const data = (await res.json()) as ApprovalDecisionResponse;
        setChoice(null);
        onDecided(data.approval, data.missionStatus);
        statusRef.current?.focus(); // the confirm buttons are gone; keep focus on the result
      } else {
        const err = (await res.json().catch(() => null)) as Partial<OpsErrorResponse> | null;
        setError(err?.message ?? `The server answered ${res.status}.`);
        setReturnTo(decision);
        setChoice(null);
      }
    } catch {
      setError("Could not reach the server. Nothing was decided.");
      setReturnTo(decision);
      setChoice(null);
    } finally {
      setBusy(false);
    }
  }

  async function copyText() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.text);
      setCopyState({ draftId: draft.id, message: "Copied" });
    } catch {
      setCopyState({ draftId: draft.id, message: "Could not copy. Select the draft text above and copy it by hand." });
    }
  }

  const pending = approval.status === "pending";
  const canApprove = approval.textMatches && approval.checkPassed;
  const canCopy = approval.status === "approved" && draft !== null && approval.draftId === draft.id && approval.textMatches;

  return (
    <div data-testid="approval-panel">
      <p className={styles.status}>{APPROVAL_NOTE}</p>
      <p ref={statusRef} tabIndex={-1} role="status" style={{ fontWeight: 700 }} data-testid="approval-status">
        <span
          aria-hidden="true"
          style={{
            display: "inline-block",
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: approvalStatusColor[approval.status],
            marginRight: 6,
          }}
        />
        {approval.status}
      </p>
      <p className={styles.status}>{approval.summary}</p>

      {!pending && (
        <p className={styles.status} data-testid="approval-decided">
          Decided by {approval.decidedBy ? opsAgentLabel(approval.decidedBy) : "unknown"}
          {approval.decidedAt ? ` on ${new Date(approval.decidedAt).toLocaleString()}` : ""}
          {approval.note ? `. Note: ${approval.note}` : "."}
        </p>
      )}

      {pending && !approval.textMatches && (
        <p className={styles.error} role="alert" data-testid="approval-text-changed">
          {APPROVAL_TEXT_CHANGED}
        </p>
      )}
      {pending && !approval.checkPassed && (
        <p className={styles.error} role="alert" data-testid="approval-check-not-passed">
          {APPROVAL_CHECK_NOT_PASSED}
        </p>
      )}

      {pending && (
        <div>
          <label className={styles.label} htmlFor="approval-note">
            Note (optional)
          </label>
          <textarea
            id="approval-note"
            className={styles.input}
            rows={2}
            maxLength={APPROVAL_LIMITS.noteMaxChars}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={busy}
          />
          {choice === null ? (
            <div className={styles.row}>
              {canApprove && (
                <button type="button" className={styles.button} data-testid="approve" disabled={busy} autoFocus={returnTo === "approve"} onClick={() => setChoice("approve")}>
                  Approve
                </button>
              )}
              <button type="button" className={`${styles.button} ${styles.secondary}`} data-testid="reject" disabled={busy} autoFocus={returnTo === "reject"} onClick={() => setChoice("reject")}>
                Reject
              </button>
            </div>
          ) : (
            <div className={styles.confirm} role="group" aria-label="Confirm your decision">
              <p id={confirmTextId}>{APPROVAL_CONFIRM[choice]}</p>
              <div className={styles.row}>
                <button type="button" className={styles.button} data-testid="confirm-decision" disabled={busy} onClick={() => send(choice)} aria-describedby={confirmTextId} autoFocus>
                  Confirm {choice}
                </button>
                <button type="button" className={`${styles.button} ${styles.secondary}`} disabled={busy} onClick={() => { setReturnTo(choice); setChoice(null); }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert" data-testid="approval-error">
          {error}
        </p>
      )}

      {canCopy && (
        <div className={styles.row}>
          <button type="button" className={styles.button} data-testid="copy-approved" onClick={copyText}>
            {APPROVAL_COPY_LABEL}
          </button>
          {copy && (
            <span role="status" className={styles.status}>
              {copy}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
