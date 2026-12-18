// The checker's verdict on the draft: verdict word, attempt, problems and the numbers it recomputed itself.
// Problem texts are fixed sentences from the checker, still rendered as plain text.
import type { CheckView, DraftView } from "@/lib/contracts/ops";
import {
  CHECK_MAX_ATTEMPTS,
  CHECK_NO_OVERRIDE_NOTE,
  CHECK_OLDER_DRAFT_NOTE,
  CHECK_RETRY_NOTE,
  CHECK_VERDICT_LABELS,
} from "@/lib/contracts/ops";
import { checkVerdictColor } from "@/lib/theme";
import styles from "./ForecastPanel.module.css";

export default function CheckPanel({ check, draft }: { check: CheckView; draft: DraftView | null }) {
  const older = draft !== null && check.draftId !== draft.id;
  return (
    <div data-testid="check-panel">
      <p data-testid="check-verdict" style={{ fontWeight: 700 }}>
        <span
          aria-hidden="true"
          style={{
            display: "inline-block",
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: checkVerdictColor[check.verdict],
            marginRight: 6,
          }}
        />
        {CHECK_VERDICT_LABELS[check.verdict]}
      </p>
      <p className={styles.note}>
        Attempt {check.attempt} of {CHECK_MAX_ATTEMPTS}
      </p>
      {older && <p className={styles.note}>{CHECK_OLDER_DRAFT_NOTE}</p>}
      {check.verdict === "retry" && <p className={styles.note}>{CHECK_RETRY_NOTE}</p>}
      {check.verdict === "needs_human" && (
        <p className={styles.warn} role="alert">
          {CHECK_NO_OVERRIDE_NOTE}
        </p>
      )}

      {check.problems.length > 0 && (
        <>
          <h3 className={styles.h3}>Problems</h3>
          <ul className={styles.list} data-testid="check-problems">
            {check.problems.map((p, i) => (
              <li key={i}>{p.text}</li>
            ))}
          </ul>
        </>
      )}

      <h3 className={styles.h3}>What the checker recomputed</h3>
      {check.checked.length === 0 ? (
        <p className={styles.muted}>Nothing recomputed.</p>
      ) : (
        <div className={styles.wrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Value</th>
                <th scope="col">From</th>
              </tr>
            </thead>
            <tbody>
              {check.checked.map((n) => (
                <tr key={n.field} data-testid="check-number" data-field={n.field}>
                  <td className={styles.num}>{n.value}</td>
                  <td className={styles.text}>{n.from}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
