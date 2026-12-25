import type { OpsEvent, OpsEventType } from "@/lib/contracts/ops";
import { opsAgentLabel } from "@/lib/contracts/ops";
import RoleDot from "./RoleDot";
import { formatClock, formatUsd } from "./metrics";
import { agentColor } from "./roles";
import styles from "./dashboard.module.css";

const TYPE_WORD: Record<OpsEventType, string> = {
  mission_started: "start",
  task_started: "task",
  thought: "thought",
  tool_call: "tool",
  tool_result: "result",
  handoff: "handoff",
  finding: "finding",
  approval_requested: "approval",
  approval_decided: "decision",
  task_finished: "done",
  mission_finished: "finish",
  error: "error",
};

const MAX_ROWS = 60;

export default function LiveFeed({ events }: { events: OpsEvent[] }) {
  const rows = events.slice(-MAX_ROWS).reverse();
  if (rows.length === 0) return <p className={styles.empty}>No events yet.</p>;
  return (
    <div className={styles.feed} role="log" aria-label="Live event feed, newest first" aria-live="polite" aria-relevant="additions" tabIndex={0} data-testid="dash-feed">
      <ol className={styles.feedList}>
      {rows.map((e) => (
        <li key={e.id} className={styles.feedRow} data-type={e.type}>
          <time className={styles.feedTime} dateTime={e.createdAt}>
            {formatClock(e.createdAt)}
          </time>
          <span className={styles.feedAgent}>
            <RoleDot color={agentColor(e.agent)} />
            {opsAgentLabel(e.agent)}
          </span>
          <span className={styles.chip} data-type={e.type}>
            {TYPE_WORD[e.type] ?? e.type}
          </span>
          <span className={styles.feedSummary}>{e.summary}</span>
          <span className={styles.feedCost}>{e.costUsd > 0 ? formatUsd(e.costUsd) : ""}</span>
        </li>
      ))}
      </ol>
    </div>
  );
}
