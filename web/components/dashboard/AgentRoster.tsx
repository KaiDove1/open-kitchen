import { CAFE_ROLE_LABELS } from "@/lib/contracts/cafe";
import type { CafeRole } from "@/lib/contracts/cafe";
import RoleDot from "./RoleDot";
import { ROLE_ORDER } from "./metrics";
import type { RoleActivity, RoleState } from "./metrics";
import { roleColor } from "./roles";
import styles from "./dashboard.module.css";

const STATE_WORD: Record<RoleState, string> = {
  working: "Working",
  done: "Finished",
  error: "Error",
  idle: "Idle",
};

export default function AgentRoster({ activity }: { activity: Record<CafeRole, RoleActivity> }) {
  return (
    <ul className={styles.roster} data-testid="agent-roster">
      {ROLE_ORDER.map((role) => {
        const a = activity[role];
        return (
          <li key={role} className={styles.rosterItem} data-state={a.state} data-role={role}>
            <RoleDot color={roleColor(role)} pulse={a.state === "working"} size={12} />
            <span className={styles.rosterName}>{CAFE_ROLE_LABELS[role]}</span>
            <span className={styles.rosterState} data-state={a.state}>
              {STATE_WORD[a.state]}
            </span>
            <span className={styles.rosterLine} title={a.line ?? undefined}>
              {a.line ?? "No events in the latest mission"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
