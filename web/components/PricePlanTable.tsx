// The pricer's proposal: one row per drink, each with its evidence in a <details>. A proposal only.
// All text (lead name, flags, reason, cafe names, quotes) is untrusted: React text only.
import type { PricedItemView, PricePlanView } from "@/lib/contracts/ops";
import { PRICE_PLAN_NOTE } from "@/lib/contracts/ops";
import { priceChangeColor } from "@/lib/theme";
import { money, SourceLink } from "./MenuItemsList";
import styles from "./PricePlanTable.module.css";

function changeText(change: number | null): { text: string; color: string } {
  if (change === null || !Number.isFinite(change)) return { text: "-", color: priceChangeColor.same };
  if (change > 0) return { text: `+$${change.toFixed(2)}`, color: priceChangeColor.up };
  if (change < 0) return { text: `-$${Math.abs(change).toFixed(2)}`, color: priceChangeColor.down };
  return { text: "no change", color: priceChangeColor.same };
}

function rangeText(it: PricedItemView): string {
  const counts = `${it.competitorItemCount} ${it.competitorItemCount === 1 ? "item" : "items"}, ${it.competitorCafeCount} ${it.competitorCafeCount === 1 ? "cafe" : "cafes"}`;
  if (it.competitorLow === null || it.competitorHigh === null) return `too few prices (${counts})`;
  return `${money(it.competitorLow)}-${money(it.competitorHigh)} (${counts})`;
}

function Row({ it }: { it: PricedItemView }) {
  const ch = changeText(it.change);
  const c = it.citations;
  return (
    <tr data-testid="price-row" data-drink={it.drink}>
      <th scope="row" className={styles.text}>
        {it.drink || "(unnamed)"}
        {it.size && it.size !== "regular" && <span className={styles.muted}> ({it.size})</span>}
      </th>
      <td className={styles.num}>{money(it.currentPrice)}</td>
      <td className={styles.num}>{money(it.proposedPrice)}</td>
      <td className={`${styles.num} ${styles.change}`} style={{ color: ch.color }}>
        {ch.text}
      </td>
      <td>{rangeText(it)}</td>
      <td>{it.basis ?? "-"}</td>
      <td>
        {it.flags.length === 0 ? (
          <span className={styles.muted}>none</span>
        ) : (
          <ul className={styles.chips}>
            {it.flags.map((f, i) => (
              <li key={i} className={styles.chip}>
                {f}
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className={styles.text}>
        {it.reason || "-"}
        <details className={styles.details}>
          <summary>Evidence for {it.drink || "this drink"}</summary>
          <p>
            Past events:{" "}
            {c.pastEventIds.length > 0 ? c.pastEventIds.join(", ") : <span className={styles.muted}>none</span>}
          </p>
          {c.menuItems.length > 0 ? (
            <ul className={styles.cites}>
              {c.menuItems.map((m) => (
                <li key={m.id}>
                  {m.cafeName || "(unnamed cafe)"}: {m.menuName || "(no name)"}, {money(m.priceUsd)}
                  {m.source?.quote && <> - &ldquo;{m.source.quote}&rdquo;</>} <SourceLink source={m.source} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>No competitor prices cited.</p>
          )}
          {c.missingMenuItems > 0 && (
            <p className={styles.warn}>
              {c.missingMenuItems} cited menu {c.missingMenuItems === 1 ? "price" : "prices"} could not be found.
            </p>
          )}
        </details>
      </td>
    </tr>
  );
}

export default function PricePlanTable({ plan }: { plan: PricePlanView }) {
  return (
    <section data-testid="price-plan" aria-label={`Price plan for ${plan.leadName}`}>
      <p data-testid="price-plan-note">{PRICE_PLAN_NOTE}</p>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <caption className={styles.muted} style={{ textAlign: "left" }}>
            Proposed drink prices for {plan.leadName}
            {plan.city ? ` (${plan.city})` : ""}
          </caption>
          <thead>
            <tr>
              <th scope="col">Drink</th>
              <th scope="col">Today</th>
              <th scope="col">Proposed</th>
              <th scope="col">Change</th>
              <th scope="col">Competitor range</th>
              <th scope="col">Basis</th>
              <th scope="col">Flags</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            {plan.items.map((it, i) => (
              <Row key={`${it.drink}-${it.size}-${i}`} it={it} />
            ))}
          </tbody>
        </table>
      </div>
      {plan.skipped.length > 0 && (
        <ul data-testid="price-skipped">
          {plan.skipped.map((d, i) => (
            <li key={i}>{d}: not priced: no evidence</li>
          ))}
        </ul>
      )}
    </section>
  );
}
