"use client";
// Detail panel for one character in the cafe view. Replay data only (the frame and the events shown so far).
import { memo, useEffect, useRef } from "react";
import { BUILDING_SIGNS, CAFE_TEST_IDS, CAFE_TEXT, cafeStaffTestId, type AgentReplayPanelProps } from "@/lib/contracts/cafe";
import { opsAgentLabel } from "@/lib/contracts/ops";
import { CafeCloseIcon } from "./CafeIcons";
import { cafeRoleDotStyle, cafeStatusPill } from "./cafeStatus";
import { cafeUiVars } from "./cafeUiVars";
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

  const status = cafeStatusPill(character);
  const stops = character.trip?.length ? character.trip : character.destination ? [character.destination] : [];

  return (
    <section className={styles.panel} style={cafeUiVars} data-testid={CAFE_TEST_IDS.panel} aria-labelledby="cafe-panel-title">
      <header className={styles.head}>
        <span className={styles.dot} style={cafeRoleDotStyle(character.role)} />
        <div className={styles.who}>
          <h2 id="cafe-panel-title" ref={headingRef} tabIndex={-1} className={styles.title}>
            {character.label}
          </h2>
          <span className={styles.pill}>
            <span className={styles.pillDot} style={{ background: status.color }} />
            {status.text}
          </span>
        </div>
        <button type="button" className={styles.close} onClick={onClose}>
          <CafeCloseIcon />
          {CAFE_TEXT.panelClose}
        </button>
      </header>
      <div className={styles.body}>
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Current task</h3>
          <p className={styles.value}>{character.lastSummary ?? "Nothing yet in this replay."}</p>
        </section>
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Last building visited</h3>
          <p className={styles.value}>
            {stops.length > 0 ? stops.map((b) => BUILDING_SIGNS[b]).join(", ") : "Has not left the room."}
          </p>
        </section>
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Recent events</h3>
          <p className={styles.note}>{CAFE_TEXT.panelNote}</p>
          {events.length === 0 ? (
            <p className={styles.note}>{CAFE_TEXT.panelEmpty}</p>
          ) : (
            <ol className={styles.events} aria-label="Events from this agent, newest first" tabIndex={0}>
              {events.map((e) => (
                <li key={e.id} className={styles.item}>
                  <span className={styles.agent}>{opsAgentLabel(e.agent)}</span> {e.summary}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  );
}

export default memo(AgentReplayPanel);
