// The forecaster's cups for the top lead beside a past event. PRIVATE: ops page only.
// All text (lead name, notes, prep list) is untrusted: React text only.
import type { ForecastView } from "@/lib/contracts/ops";
import { FORECAST_ASSUMPTIONS_HEADING, FORECAST_NOTE } from "@/lib/contracts/ops";
import { findingBadgeColor } from "@/lib/theme";
import styles from "./ForecastPanel.module.css";

const num = (n: number | null) => (n === null || !Number.isFinite(n) ? "-" : String(n));
const cups = (n: number | null) => (n === null || !Number.isFinite(n) ? "-" : String(Math.round(n)));

export default function ForecastPanel({ forecast }: { forecast: ForecastView }) {
  const b = forecast.baseline;
  return (
    <div data-testid="forecast">
      <p className={styles.note} data-testid="forecast-note">
        <span className={styles.tag} style={{ background: findingBadgeColor.private }}>
          private
        </span>
        {FORECAST_NOTE}
      </p>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Drink</th>
              <th scope="col">Forecast cups</th>
              <th scope="col" data-testid="baseline-label">
                {b ? `${b.label} cups` : "Past event cups"}
              </th>
            </tr>
          </thead>
          <tbody>
            {forecast.drinks.map((d) => (
              <tr key={d.drink} data-testid="forecast-row" data-drink={d.drink}>
                <th scope="row" className={styles.text}>{d.drink || "(unnamed)"}</th>
                <td className={styles.num}>{cups(d.cups)}</td>
                <td className={styles.num}>{cups(d.baselineCups)}</td>
              </tr>
            ))}
            <tr className={styles.total} data-testid="forecast-total">
              <th scope="row">Total</th>
              <td className={styles.num}>{cups(forecast.totalCups)}</td>
              <td className={styles.num}>{b ? cups(b.totalCups) : "-"}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className={styles.note} data-testid="baseline-event">
        {b ? (
          <>
            {b.label}: {b.eventName || "(unnamed event)"}
            {b.date ? `, ${b.date}` : ""}
          </>
        ) : (
          "No past event with sales to compare."
        )}
      </p>
      <ul className={styles.list}>
        <li data-testid="forecast-peak">Peak hour cups: {cups(forecast.peakHourCups)}</li>
        <li data-testid="forecast-staff">Staff needed: {num(forecast.staffNeeded)}</li>
      </ul>
      {forecast.prepList.length > 0 && (
        <>
          <h3 className={styles.h3}>Prep list</h3>
          <ul className={styles.list} data-testid="forecast-prep">
            {forecast.prepList.map((p, i) => (
              <li key={i} className={styles.text}>{p}</li>
            ))}
          </ul>
        </>
      )}
      {forecast.notes.length > 0 && (
        <>
          <h3 className={styles.h3}>Notes</h3>
          <ul className={styles.list} data-testid="forecast-notes">
            {forecast.notes.map((n, i) => (
              <li key={i} className={styles.text}>{n}</li>
            ))}
          </ul>
        </>
      )}
      {forecast.assumptions.length > 0 && (
        <>
          <h3 className={styles.h3}>{FORECAST_ASSUMPTIONS_HEADING}</h3>
          <ul className={styles.list} data-testid="forecast-assumptions">
            {forecast.assumptions.map((a, i) => (
              <li key={i} className={styles.text}>{a}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
