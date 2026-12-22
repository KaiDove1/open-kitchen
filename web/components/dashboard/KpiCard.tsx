import type { ReactNode } from "react";
import Sparkline from "./Sparkline";
import styles from "./dashboard.module.css";

export type KpiTone = "neutral" | "good" | "warn";

export default function KpiCard({
  label,
  value,
  hint,
  spark,
  tone = "neutral",
  ratio,
  href,
  testId,
  index,
}: {
  label: string;
  value: ReactNode;
  hint: ReactNode;
  spark?: number[];
  tone?: KpiTone;
  ratio?: number | null;
  href?: string;
  testId: string;
  index: number;
}) {
  const body = (
    <>
      <span className={styles.kpiLabel}>{label}</span>
      <span className={styles.kpiValue} data-tone={tone}>
        {value}
      </span>
      <span className={styles.kpiHint}>{hint}</span>
      {ratio != null && (
        <span className={styles.meter} aria-hidden="true">
          <span className={styles.meterFill} style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%` }} />
        </span>
      )}
      {spark && spark.length > 1 && (
        <span className={styles.kpiSpark}>
          <Sparkline values={spark} />
        </span>
      )}
    </>
  );
  const common = { className: `${styles.card} ${styles.kpi} ${styles.rise}`, style: { "--i": index } as React.CSSProperties, "data-testid": testId };
  return href ? (
    <a href={href} {...common}>
      {body}
    </a>
  ) : (
    <div {...common}>{body}</div>
  );
}
