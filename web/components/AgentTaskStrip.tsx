// "Who is working", the menu agent, pricer, forecaster and drafter: one card each, beside the scouts. Hidden when empty.
import type { AgentTaskView } from "@/lib/contracts/ops";
import { opsAgentLabel } from "@/lib/contracts/ops";
import StatusBadge from "./StatusBadge";
import styles from "./ScoutStrip.module.css";

export default function AgentTaskStrip({ tasks }: { tasks: AgentTaskView[] }) {
  if (tasks.length === 0) return null;
  return (
    <section className={styles.strip} data-testid="agent-task-strip" aria-label="Menu, pricer, forecaster and drafter">
      <ul className={styles.list}>
        {tasks.map((t) => (
          <li key={t.taskId} className={styles.card} data-testid="agent-task-card" data-agent={t.agent}>
            <span className={styles.region}>{t.label || opsAgentLabel(t.agent)}</span>
            <StatusBadge status={t.status} />
          </li>
        ))}
      </ul>
    </section>
  );
}
