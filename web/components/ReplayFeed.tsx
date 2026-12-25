"use client";
// The feed beside the map: the events shown so far, newest at the bottom. Text only (summaries are web text).
import { useEffect, useRef } from "react";
import type { ReplayEvent } from "@/lib/contracts/replay";
import { opsAgentLabel } from "@/lib/contracts/ops";
import styles from "./ReplayFeed.module.css";

export default function ReplayFeed({ events }: { events: ReplayEvent[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  // Keep the newest event in view as the replay adds more.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [events.length]);
  return (
    <ol ref={listRef} className={styles.feed} data-testid="replay-feed" aria-label="Events so far" tabIndex={0}>
      {events.map((e) => (
        <li key={e.id} data-testid="replay-event" data-event-id={e.id} className={styles.item}>
          <span className={styles.agent}>{opsAgentLabel(e.agent)}</span> <span className={styles.type}>{e.type}</span>{" "}
          {e.summary}
        </li>
      ))}
    </ol>
  );
}
