import type { ScoreboardView } from "@/lib/contracts/scoreboard";
import { countOf } from "@/lib/contracts/scoreboard";
import RoleDot from "./RoleDot";
import { formatMs, formatUsd, median } from "./metrics";
import { agentColor } from "./roles";
import styles from "./dashboard.module.css";

export default function AgentTable({ scoreboard, durations }: { scoreboard: ScoreboardView; durations: Record<string, number[]> }) {
  const maxCost = Math.max(...scoreboard.agents.map((a) => a.costUsd), 0.0001);
  return (
    <div className={styles.tableScroll} role="group" aria-label="Per-agent table, scrolls sideways" tabIndex={0}>
      <table className={styles.dataTable} data-testid="agent-table">
        <caption className={styles.sr}>Per-agent tasks, median task time and cost, real missions only</caption>
        <thead>
          <tr>
            <th scope="col">Agent</th>
            <th scope="col" className={styles.numCol}>Tasks done</th>
            <th scope="col" className={styles.numCol}>Median time</th>
            <th scope="col" className={styles.numCol}>Cost / mission</th>
            <th scope="col" className={styles.numCol}>Total cost</th>
          </tr>
        </thead>
        <tbody>
          {scoreboard.agents.map((a) => {
            const m = median(durations[a.agent] ?? []);
            return (
              <tr key={a.agent}>
                <th scope="row">
                  <span className={styles.agentCell}>
                    <RoleDot color={agentColor(a.agent)} />
                    {a.label}
                  </span>
                </th>
                <td className={styles.numCol}>{countOf(a.tasks)}</td>
                <td className={styles.numCol}>{m === null ? "n/a" : formatMs(m)}</td>
                <td className={styles.numCol}>{a.missions > 0 ? formatUsd(a.costUsd / a.missions) : "n/a"}</td>
                <td className={styles.numCol}>
                  <span className={styles.costCell}>
                    <span className={styles.costBar} aria-hidden="true">
                      <span style={{ width: `${(a.costUsd / maxCost) * 100}%`, background: agentColor(a.agent) }} />
                    </span>
                    {formatUsd(a.costUsd)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
