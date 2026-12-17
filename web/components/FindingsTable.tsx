// Table of the leads a mission found. All text comes from the web, so it is rendered as React text only.
// A link is made only from the ...Href fields (already checked as http/https by the server); otherwise plain text.
import type { Finding } from "@/lib/contracts/ops";
import styles from "./FindingsTable.module.css";

function Link({ href, children }: { href: string | null; children: string }) {
  if (!href) return <span className={styles.url}>{children}</span>;
  return (
    <a className={styles.link} href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

export default function FindingsTable({ findings }: { findings: Finding[] }) {
  if (findings.length === 0) return <p className={styles.empty}>No leads yet.</p>;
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
            <th scope="col">Score</th>
            <th scope="col">Quotes checked</th>
            <th scope="col">Sources</th>
            <th scope="col">Application</th>
          </tr>
        </thead>
        <tbody>
          {findings.map((f) => (
            <tr key={f.id} data-testid="finding-row">
              <th scope="row">{f.title}</th>
              <td>{f.city ?? "-"}</td>
              <td>{f.startDate ?? "-"}</td>
              <td>{f.eventType ?? "-"}</td>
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
