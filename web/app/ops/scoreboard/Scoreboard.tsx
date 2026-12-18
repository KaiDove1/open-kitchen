"use client";
// Scoreboard: every count is "N of M" (countOf), never a percentage. Reads only GET /api/ops/scoreboard.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { CountOf, ScoreboardView } from "@/lib/contracts/scoreboard";
import { SCOREBOARD_EMPTY, SCOREBOARD_NOTE, countOf } from "@/lib/contracts/scoreboard";
import { opsVars } from "../vars";
import styles from "../ops.module.css";

function Block({ title, rows }: { title: string; rows: [string, CountOf][] }) {
  return (
    <section aria-label={title}>
      <h2 className={styles.h2}>{title}</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <tbody>
            {rows.map(([label, c]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td className={styles.num}>{countOf(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Scoreboard() {
  const [data, setData] = useState<ScoreboardView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/ops/scoreboard", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<ScoreboardView>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className={styles.page} style={opsVars}>
      <p className={styles.note}>
        <Link className={styles.link} href="/ops">
          Back to missions
        </Link>
      </p>
      <h1 className={styles.h1}>Ops: scoreboard</h1>
      <p className={styles.note} data-testid="scoreboard-note">
        {data && data.missions.done.total === 0 ? SCOREBOARD_EMPTY : SCOREBOARD_NOTE}
      </p>
      {failed && (
        <p role="alert" className={styles.error}>
          Could not load /api/ops/scoreboard.
        </p>
      )}
      {!data && !failed && <p className={styles.note}>Loading.</p>}

      {data && data.missions.done.total > 0 && (
        <div data-testid="scoreboard">
          <p className={styles.note}>
            Since {data.since ? new Date(data.since).toLocaleDateString() : "the start"}; as of{" "}
            {new Date(data.serverTime).toLocaleString()}.
          </p>

          <h2 className={styles.h2}>Agents</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table} data-testid="scoreboard-agents">
              <thead>
                <tr>
                  <th scope="col">Agent</th>
                  <th scope="col" className={styles.num}>Tasks done</th>
                  <th scope="col" className={styles.num}>Missions</th>
                  <th scope="col" className={styles.num}>Cost</th>
                </tr>
              </thead>
              <tbody>
                {data.agents.map((a) => (
                  <tr key={a.agent} data-testid="scoreboard-agent" data-agent={a.agent}>
                    <th scope="row">{a.label}</th>
                    <td className={styles.num}>{countOf(a.tasks)}</td>
                    <td className={styles.num}>{a.missions}</td>
                    <td className={styles.num}>${a.costUsd.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Block
            title="Checker"
            rows={[
              ["Passed", data.checker.passed],
              ["Sent back for a retry", data.checker.retries],
              ["Needs a person", data.checker.needsHuman],
            ]}
          />
          <Block
            title="Approvals"
            rows={[
              ["Approved", data.approvals.approved],
              ["Rejected", data.approvals.rejected],
              ["Pending", data.approvals.pending],
            ]}
          />
          <Block
            title="Missions"
            rows={[
              ["Done", data.missions.done],
              ["Waiting for approval", data.missions.waitingApproval],
              ["Failed", data.missions.failed],
              ["Cancelled", data.missions.cancelled],
              ["Unfinished", data.missions.unfinished],
            ]}
          />
          <p className={styles.note}>
            Total cost of these missions: ${data.missions.costUsd.toFixed(4)}.
          </p>
        </div>
      )}
    </main>
  );
}
