// Table of the leads a mission found. All text comes from the web, so it is rendered as React text only.
// A link is made only from the ...Href fields (already checked as http/https by the server); otherwise plain text.
import type { EventScoreView, Finding } from "@/lib/contracts/ops";
import styles from "./FindingsTable.module.css";

function Link({ href, children }: { href: string | null; children: string }) {
  if (!href) return <span className={styles.url}>{children}</span>;
  return (
    <a className={styles.link} href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

// Pair each lead with its analyst score (last score per leadId wins), then rank by score desc, unscored last.
// Array.sort is stable, so ties keep the oldest-first order the server sends.
function rankLeads(findings: Finding[], scores: EventScoreView[]) {
  const byLead = new Map<string, EventScoreView>();
  for (const s of scores) if (s.leadId) byLead.set(s.leadId, s);
  const rows = findings.map((f) => ({ f, s: byLead.get(f.id) ?? null }));
  const val = (r: { s: EventScoreView | null }) => r.s?.score ?? -1;
  return rows.sort((a, b) => val(b) - val(a));
}

function Reasons({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <strong>{title}</strong>
      <ul className={styles.notes}>
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

function AnalystCell({ s }: { s: EventScoreView | null }) {
  if (!s || s.score === null) return <span data-testid="analyst-score">—</span>;
  const hasDetails = s.band !== null || s.reasons.length > 0 || s.risks.length > 0;
  return (
    <>
      <span data-testid="analyst-score">{Math.round(s.score)}</span>
      {hasDetails && (
        <details className={styles.details} data-testid="score-details">
          <summary>{s.band ? `Profit band: ${s.band}` : "Why"}</summary>
          <Reasons title="Reasons" items={s.reasons} />
          <Reasons title="Risks" items={s.risks} />
        </details>
      )}
    </>
  );
}

export default function FindingsTable({ findings, scores = [] }: { findings: Finding[]; scores?: EventScoreView[] }) {
  if (findings.length === 0) return <p className={styles.empty}>No leads yet.</p>;
  const rows = rankLeads(findings, scores);
  return (
    <div className={styles.wrap}>
      <table className={styles.table} data-testid="findings-table">
        <caption style={{ position: "absolute", left: -9999 }}>Leads found by this mission</caption>
        <thead>
          <tr>
            <th scope="col">Event</th>
            <th scope="col">City</th>
            <th scope="col">Date</th>
            <th scope="col">Type</th>
            <th scope="col">Analyst score (0-100)</th>
            <th scope="col">Scout confidence (0-1)</th>
            <th scope="col">Quotes checked</th>
            <th scope="col">Sources</th>
            <th scope="col">Application</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ f, s }) => (
            <tr key={f.id} data-testid="finding-row">
              <th scope="row">{f.title}</th>
              <td>{f.city ?? "-"}</td>
              <td>{f.startDate ?? "-"}</td>
              <td>{f.eventType ?? "-"}</td>
              <td>
                <AnalystCell s={s} />
              </td>
              <td>{f.score === null ? "-" : f.score.toFixed(2)}</td>
              <td>{f.quotesCheckedOnPage === null ? "-" : f.quotesCheckedOnPage ? "yes" : "no"}</td>
              <td>
                {f.sources.length === 0 ? (
                  "-"
                ) : (
                  <ul className={styles.sources}>
                    {f.sources.map((s, i) => (
                      <li key={i}>
                        <Link href={s.href}>{s.url}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </td>
              <td>
                {f.applicationUrl ? <Link href={f.applicationHref}>{f.applicationUrl}</Link> : "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
