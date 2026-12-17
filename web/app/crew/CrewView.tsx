"use client";
// Polls /api/crew every 2 seconds and shows the map plus the table.
import { useEffect, useState } from "react";
import type { CrewSnapshot } from "@/lib/contracts/crew";
import { palette, radius, space } from "@/lib/theme";
import CrewGraph from "./CrewGraph";
import CrewTable from "./CrewTable";
import styles from "./crew.module.css";

const POLL_MS = 2000;

export default function CrewView() {
  const [snapshot, setSnapshot] = useState<CrewSnapshot | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/crew", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as CrewSnapshot;
        if (alive) {
          setSnapshot(data);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true); // keep the last good snapshot
      }
    }
    load();
    const id = setInterval(load, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const vars = {
    "--sp-xs": `${space.xs}px`,
    "--sp-sm": `${space.sm}px`,
    "--sp-md": `${space.md}px`,
    "--sp-lg": `${space.lg}px`,
    "--r-md": `${radius.md}px`,
    "--line": palette.line,
    "--muted": palette.muted,
    "--accent": palette.accent,
  } as React.CSSProperties;

  return (
    <main className={styles.page} style={vars}>
      <h1 className={styles.h1}>Build crew</h1>
      <p className={styles.note}>
        Dev only. Live from .claude/agents/ and the crew activity log. Updates every 2 seconds while this tab is
        visible.
      </p>

      {failed && (
        <p role="alert" className={styles.warn}>
          Could not reach /api/crew. Showing the last good snapshot{snapshot ? "" : " (none yet)"}.
        </p>
      )}
      {!snapshot && !failed && <p className={styles.note}>Loading.</p>}

      {snapshot && (
        <>
          <p className={styles.note} aria-live="polite">
            Last updated {new Date(snapshot.generatedAt).toLocaleTimeString()}. Recent means finished within{" "}
            {snapshot.recentWindowMinutes} minutes.
          </p>
          {!snapshot.logFound && <p className={styles.warn}>No crew activity log yet. Everyone shows as idle.</p>}
          <CrewGraph snapshot={snapshot} />
          <CrewTable snapshot={snapshot} />
        </>
      )}
    </main>
  );
}
