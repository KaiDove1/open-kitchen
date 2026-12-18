"use client";
// Detail panel for one character in the cafe view. Replay data only (the frame and the events shown so far).
import { memo, useEffect, useRef } from "react";
import { CAFE_TEST_IDS, CAFE_TEXT, cafeStaffLine, cafeStaffTestId, type AgentReplayPanelProps } from "@/lib/contracts/cafe";
import { opsAgentLabel } from "@/lib/contracts/ops";
import styles from "./AgentReplayPanel.module.css";

function AgentReplayPanel({ character, events, onClose }: AgentReplayPanelProps) {
  const onCloseRef = useRef(onClose);
  const roleRef = useRef(character.role);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    onCloseRef.current = onClose;
    roleRef.current = character.role;
  }, [onClose, character.role]);
  // Focus moves to the panel heading when it opens, and back to the staff button when it closes.
  useEffect(() => {
    headingRef.current?.focus();
    return () => {
      document.querySelector<HTMLElement>(`[data-testid="${cafeStaffTestId(roleRef.current)}"]`)?.focus();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section className={styles.panel} data-testid={CAFE_TEST_IDS.panel} aria-labelledby="cafe-panel-title">
      <div className={styles.head}>
        <h2 id="cafe-panel-title" ref={headingRef} tabIndex={-1} className={styles.title}>
          {character.label}
        </h2>
        <button type="button" className={styles.close} onClick={onClose}>
          {CAFE_TEXT.panelClose}
        </button>
      </div>
      <p className={styles.state}>{cafeStaffLine(character)}</p>
      <p className={styles.note}>{CAFE_TEXT.panelNote}</p>
      {events.length === 0 ? (
        <p className={styles.note}>{CAFE_TEXT.panelEmpty}</p>
      ) : (
        <ol className={styles.events} aria-label="Events from this agent, newest first">
          {events.map((e) => (
            <li key={e.id} className={styles.item}>
              <span className={styles.agent}>{opsAgentLabel(e.agent)}</span> {e.summary}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default memo(AgentReplayPanel);
