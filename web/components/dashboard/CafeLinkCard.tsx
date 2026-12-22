import Link from "next/link";
import { replayPagePath } from "@/lib/contracts/replay";
import { ROLE_ORDER } from "./metrics";
import { roleColor } from "./roles";
import styles from "./dashboard.module.css";

export default function CafeLinkCard({ replayMissionId }: { replayMissionId: string | null }) {
  return (
    <div className={styles.cafeCard} data-testid="cafe-card">
      <svg viewBox="0 0 300 74" className={styles.cafeArt} aria-hidden="true">
        <rect x="0" y="58" width="300" height="3" rx="1.5" className={styles.cafeFloor} />
        {ROLE_ORDER.map((role, i) => {
          const x = 18 + i * 29;
          return (
            <g key={role}>
              <rect x={x - 8} y={34} width={16} height={24} rx={6} fill={roleColor(role)} stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
              <circle cx={x} cy={24} r={8} fill="#f1c9a5" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
            </g>
          );
        })}
      </svg>
      <h3 className={styles.cafeTitle}>The cafe view</h3>
      <p className={styles.cafeText}>The same ten agents, walking around a 3D cafe as their events arrive.</p>
      <div className={styles.actions}>
        <Link href="/cafe" className={`${styles.btn} ${styles.btnPrimary}`} data-testid="cafe-link">
          Open the cafe
        </Link>
        {replayMissionId && (
          <Link href={replayPagePath(replayMissionId, "cafe")} className={styles.btnGhost} data-testid="cafe-replay-link">
            Replay the latest mission
          </Link>
        )}
      </div>
    </div>
  );
}
