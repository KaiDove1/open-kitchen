"use client";
// Starts a scout mission. The page only inserts a queued mission; the worker in agents/ runs it.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { NewMissionRequest, NewMissionResponse, OpsErrorResponse } from "@/lib/contracts/ops";
import { OPS_LIMITS } from "@/lib/contracts/ops";
import styles from "./ops.module.css";

export default function NewMissionForm({ busy }: { busy: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [request, setRequest] = useState("");
  const [isDemo, setIsDemo] = useState(true);
  const [confirmSpend, setConfirmSpend] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const tooShort = request.trim().length < OPS_LIMITS.requestMinChars;
  const needsConfirm = !isDemo && !confirmSpend;
  const disabled = busy || sending || tooShort || needsConfirm;
  const reason = busy
    ? "A mission is already queued or running. Wait for it to finish."
    : tooShort
      ? `Type at least ${OPS_LIMITS.requestMinChars} characters.`
      : needsConfirm
        ? "Tick the spend box to run for real."
        : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;
    setSending(true);
    setMessage(null);
    const body: NewMissionRequest = { request: request.trim(), isDemo, confirmSpend: !isDemo && confirmSpend };
    try {
      const res = await fetch("/api/ops/missions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 201) {
        const { mission } = (await res.json()) as NewMissionResponse;
        router.push(`/ops/${mission.id}`);
        return;
      }
      const err = (await res.json().catch(() => null)) as OpsErrorResponse | null;
      setMessage(err?.message ?? `The server answered ${res.status}.`);
    } catch {
      setMessage("Could not reach the server.");
    }
    setSending(false);
    inputRef.current?.focus();
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-label="New mission">
      <label className={styles.label} htmlFor="mission-request">
        Where and when, e.g. Charlottesville, March to May
      </label>
      <input
        id="mission-request"
        ref={inputRef}
        className={styles.input}
        type="text"
        maxLength={OPS_LIMITS.requestMaxChars}
        value={request}
        onChange={(e) => setRequest(e.target.value)}
        aria-describedby={message ? "mission-hint mission-error" : "mission-hint"}
      />
      <label className={styles.check}>
        <input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} />
        Demo run ($0, made-up data)
      </label>
      {!isDemo && (
        <label className={styles.check}>
          <input type="checkbox" checked={confirmSpend} onChange={(e) => setConfirmSpend(e.target.checked)} />
          {OPS_LIMITS.confirmSpendLabel}
        </label>
      )}
      <button className={styles.button} type="submit" disabled={disabled}>
        {sending ? "Starting." : "Start mission"}
      </button>
      <p id="mission-hint" className={styles.note} aria-live="polite">
        {reason ?? "Ready."}
      </p>
      {message && (
        <p id="mission-error" role="alert" className={styles.error} data-testid="form-error">
          {message}
        </p>
      )}
    </form>
  );
}
