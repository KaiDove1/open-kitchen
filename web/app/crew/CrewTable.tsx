// Table of crew members and the recent runs list. Works without the graph.
import type { CrewMember, CrewRun, CrewSnapshot } from "@/lib/contracts/crew";
import { statusColor } from "@/lib/theme";
import styles from "./crew.module.css";

function time(iso: string | null): string {
  return iso ? new Date(iso).toLocaleTimeString() : "never";
}

function StatusWord({ status }: { status: CrewMember["status"] }) {
  return (
    <span className={styles.status}>
      <span aria-hidden="true" style={{ color: statusColor[status] }}>
        {"\u25CF"}
      </span>{" "}
      {status}
    </span>
  );
}

function runEnd(r: CrewRun): string {
  if (r.endedAt) return `ended ${time(r.endedAt)}`;
  return r.stale ? "no stop seen" : "running";
}

export default function CrewTable({ snapshot }: { snapshot: CrewSnapshot }) {
  return (
    <>
      <h2 className={styles.h2}>Crew</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Status</th>
              <th scope="col">Model</th>
              <th scope="col">Current or last task</th>
              <th scope="col">Last run</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.members.map((m) => (
              <tr key={m.name}>
                <th scope="row">
                  {m.name}
                  <span className={styles.sub}> {m.group}</span>
                </th>
                <td>
                  <StatusWord status={m.status} />
                </td>
                <td>{m.model}</td>
                <td>{m.status === "working" ? (m.currentTask ?? "(task not logged)") : (m.lastTask ?? "none yet")}</td>
                <td>
                  {m.lastStartedAt
                    ? `${time(m.lastStartedAt)}${m.lastEndedAt ? " to " + time(m.lastEndedAt) : ""}`
                    : "none"}
                  {m.runCount > 0 && <span className={styles.sub}> ({m.runCount} runs)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={styles.h2}>Recent runs</h2>
      {snapshot.recentRuns.length === 0 ? (
        <p className={styles.note}>No runs yet.</p>
      ) : (
        <ul className={styles.runs}>
          {snapshot.recentRuns.map((r, i) => (
            <li key={`${r.agent}-${r.startedAt}-${i}`} className={r.stale ? styles.stale : undefined}>
              <strong>{r.agent}</strong> {r.task ?? "(task not logged)"}
              <span className={styles.sub}>
                {" "}
                started {time(r.startedAt)}, {runEnd(r)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
