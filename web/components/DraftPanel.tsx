// The drafter's application letter. Draft only. The text is UNTRUSTED: React text inside <pre>, never HTML or Markdown.
// No forecast numbers here: the forecast is private and only linked.
import type { DraftView, ForecastView, PricePlanView } from "@/lib/contracts/ops";
import { CHECK_MAX_ATTEMPTS, DRAFT_INCOMPLETE_PREFIX, DRAFT_NOTE, DRAFT_TEMPLATE_BADGE, OPS_SECTION_IDS } from "@/lib/contracts/ops";
import { findingBadgeColor } from "@/lib/theme";
import styles from "./ForecastPanel.module.css";

function Source({ label, id, shownId, anchor }: { label: string; id: string | null; shownId: string | undefined; anchor: string }) {
  if (id === null) return <li data-testid="draft-input">{label}: none</li>;
  if (id === shownId) {
    return (
      <li data-testid="draft-input">
        {label}:{" "}
        <a className={styles.link} href={`#${anchor}`}>
          shown on this page
        </a>
      </li>
    );
  }
  return (
    <li data-testid="draft-input">
      {label}: {id} (not on this page)
    </li>
  );
}

export default function DraftPanel({
  draft,
  pricePlan,
  forecast,
}: {
  draft: DraftView;
  pricePlan: PricePlanView | null;
  forecast: ForecastView | null;
}) {
  return (
    <div data-testid="draft">
      {draft.missing.length > 0 && (
        <p className={styles.warn} role="alert" data-testid="draft-incomplete">
          {DRAFT_INCOMPLETE_PREFIX + draft.missing.join(", no ")}
        </p>
      )}
      <p className={styles.note} data-testid="draft-note">{DRAFT_NOTE}</p>
      {draft.paragraphFrom === "template" && (
        <p className={styles.note}>
          <span
            className={styles.tag}
            style={{ background: findingBadgeColor.template }}
            data-testid="draft-template-badge"
          >
            {DRAFT_TEMPLATE_BADGE}
          </span>
        </p>
      )}
      {draft.attempt > 1 && (
        <p className={styles.note} data-testid="draft-attempt">
          Attempt {draft.attempt} of {CHECK_MAX_ATTEMPTS}
        </p>
      )}
      <pre className={styles.letter} data-testid="draft-text">{draft.text}</pre>

      <h3 className={styles.h3}>Number → where it came from</h3>
      {draft.numbersUsed.length === 0 ? (
        <p className={styles.muted}>No numbers in this draft.</p>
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
              {draft.numbersUsed.map((n) => (
                <tr key={n.field} data-testid="draft-number" data-field={n.field}>
                  <td className={styles.num}>{n.value}</td>
                  <td className={styles.text}>{n.from}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className={styles.h3}>Built from</h3>
      <ul className={styles.list}>
        <Source label="Price plan" id={draft.inputs.pricePlanId} shownId={pricePlan?.id} anchor={OPS_SECTION_IDS.pricePlan} />
        <Source label="Forecast" id={draft.inputs.forecastId} shownId={forecast?.id} anchor={OPS_SECTION_IDS.forecast} />
        {draft.inputs.profileVersion && <li>Profile version: {draft.inputs.profileVersion}</li>}
      </ul>
    </div>
  );
}
