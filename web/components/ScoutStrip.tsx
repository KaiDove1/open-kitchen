// "Who is working": one card per scout of a mission, with a line saying how many are running. Hidden when empty.
import type { ScoutView } from "@/lib/contracts/ops";
import StatusBadge from "./StatusBadge";
import styles from "./ScoutStrip.module.css";

function summaryLine(scouts: ScoutView[]): string {
  const running = scouts.filter((s) => s.status === "running").length;
  const n = scouts.length;
  const noun = n === 1 ? "scout" : "scouts";
  if (running > 0) return `${running} ${running === 1 ? "scout" : "scouts"} working`;
  const allFinished = scouts.every((s) => s.status === "done");
  return allFinished ? `${n} ${noun}, all finished` : `${n} ${noun}, none running`;
}

export default function ScoutStrip({ scouts }: { scouts: ScoutView[] }) {
  if (scouts.length === 0) return null;
  return (
    <section className={styles.strip} data-testid="scout-strip" aria-label="Scouts">
      <p className={styles.working} data-testid="scouts-working">
        {summaryLine(scouts)}
      </p>
      <ul className={styles.list}>
        {scouts.map((s) => (
          <li key={s.taskId} className={styles.card} data-testid="scout-card">
            <span className={styles.region}>{s.regionLabel}</span>
            {s.focus && <span className={styles.focus}>{s.focus}</span>}
            <StatusBadge status={s.status} />
            <span className={styles.leads}>
              {s.leadsFound} {s.leadsFound === 1 ? "lead" : "leads"} found
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
