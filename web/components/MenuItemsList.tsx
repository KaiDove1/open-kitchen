// "Menu prices collected": one row per menu_item finding (a drink price from another cafe's own menu page).
// All text comes from the web: React text only; a link only when source.href is non-null.
import type { FindingSource, MenuItemView } from "@/lib/contracts/ops";
import styles from "./MenuItemsList.module.css";

export function money(n: number | null): string {
  return n === null || !Number.isFinite(n) ? "-" : `$${n.toFixed(2)}`;
}

// The page the price came from: a link when href is a safe http(s) URL, else the URL as plain text.
export function SourceLink({ source }: { source: FindingSource | null }) {
  if (!source) return <span className={styles.muted}>no link</span>;
  const label = source.url || "source";
  if (source.href) {
    return (
      <a className={styles.link} href={source.href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  }
  return <span className={styles.text}>{label}</span>;
}

export default function MenuItemsList({ items }: { items: MenuItemView[] }) {
  if (items.length === 0) return null;
  return (
    <section data-testid="menu-items" aria-label="Menu prices collected">
      <div className={styles.wrap}>
        <table className={styles.table}>
          <caption className={styles.muted} style={{ textAlign: "left" }}>
            Prices read from other cafes&apos; own menu pages.
          </caption>
          <thead>
            <tr>
              <th scope="col">Cafe</th>
              <th scope="col">Drink</th>
              <th scope="col">Price</th>
              <th scope="col">Link</th>
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id} data-testid="menu-item" data-drink={m.drink} data-cited={m.citedByPlan ? "true" : "false"}>
                <th scope="row" className={styles.text}>
                  {m.cafeName || "(unnamed cafe)"}
                  {m.city && <span className={styles.muted}> ({m.city})</span>}
                </th>
                <td className={styles.text}>
                  {m.drink === "other" ? (
                    <>
                      {m.menuName || "-"} <span className={styles.muted}>(not used)</span>
                    </>
                  ) : (
                    <>
                      {m.drink}
                      {m.menuName && m.menuName !== m.drink && <span className={styles.muted}> ({m.menuName})</span>}
                    </>
                  )}
                  {(m.sizeLabel || m.sizeOz !== null) && (
                    <span className={styles.muted}>
                      {" "}
                      {[m.sizeLabel, m.sizeOz !== null ? `${m.sizeOz} oz` : null].filter(Boolean).join(", ")}
                    </span>
                  )}
                  {m.citedByPlan && <span className={styles.used}> - used in the plan</span>}
                </td>
                <td className={styles.num}>{money(m.priceUsd)}</td>
                <td>
                  <SourceLink source={m.source} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
