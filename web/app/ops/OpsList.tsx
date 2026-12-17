"use client";
// Mission table, budget line and the new-mission form. Refreshes every few seconds while a mission is queued or running.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { MissionListResponse } from "@/lib/contracts/ops";
import { OPS_LIMITS } from "@/lib/contracts/ops";
import StatusBadge from "@/components/StatusBadge";
import NewMissionForm from "./NewMissionForm";
import { opsVars } from "./vars";
import styles from "./ops.module.css";

const REFRESH_MS = 3000;

export default function OpsList() {
  const [data, setData] = useState<MissionListResponse | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ops/missions", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as MissionListResponse);
      setFailed(false);
    } catch {
      setFailed(true); // keep the last good list
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [load]);

  const active = data?.missions.some((m) => m.status === "queued" || m.status === "running") ?? false;
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      if (!document.hidden) load();
    };
    const id = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active, load]);

  return (
    <main className={styles.page} style={opsVars}>
      <h1 className={styles.h1}>Ops: missions</h1>
      <p className={styles.note}>Dev only. Real missions from the events log, so never public.</p>
      <nav aria-label="Ops pages">
        <Link className={styles.link} href="/ops/scoreboard">
          Scoreboard
        </Link>
      </nav>

      {failed && (
        <p role="alert" className={styles.warn}>
          Could not reach /api/ops/missions. Showing the last good list{data ? "" : " (none yet)"}.
        </p>
      )}
      {!data && !failed && <p className={styles.note}>Loading.</p>}

      {data && (
        <p data-testid="budget" aria-live="polite">
          ${data.budget.remainingUsd.toFixed(2)} of ${data.budget.limitUsd} left since {data.budget.since}
        </p>
      )}

      <NewMissionForm busy={data?.busy ?? false} />

      <h2 className={styles.h2}>Missions</h2>
      {data && data.missions.length === 0 && <p className={styles.note}>No missions yet.</p>}
      {data && data.missions.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table} data-testid="mission-table">
            <caption className={styles.sr}>Missions, newest first (up to {OPS_LIMITS.listLimit})</caption>
            <thead>
              <tr>
                <th scope="col">Mission</th>
                <th scope="col">Status</th>
                <th scope="col">Created</th>
                <th scope="col" className={styles.num}>Cost</th>
                <th scope="col" className={styles.num}>Leads</th>
              </tr>
            </thead>
            <tbody>
              {data.missions.map((m) => (
                <tr key={m.id} data-testid="mission-row">
                  <th scope="row">
                    <Link className={styles.link} href={`/ops/${m.id}`}>
                      {m.title}
                    </Link>
                    {m.isDemo && <span className={styles.badge}>demo</span>}
                  </th>
                  <td>
                    <StatusBadge status={m.status} />
                  </td>
                  <td>{new Date(m.createdAt).toLocaleString()}</td>
                  <td className={styles.num}>${m.costUsd.toFixed(4)}</td>
                  <td className={styles.num}>{m.leadCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
