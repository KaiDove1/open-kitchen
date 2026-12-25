"use client";
import Link from "next/link";
import { useState } from "react";
import type { Mission } from "@/lib/contracts/ops";
import { MISSION_STATUS_LABELS } from "@/lib/contracts/ops";
import { missionStatusColor } from "@/lib/theme";
import { formatUsd, median } from "./metrics";
import styles from "./dashboard.module.css";

const W = 720;
const H = 210;
const LEFT = 52;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 26;

export default function CostChart({ missions }: { missions: Mission[] }) {
  const [active, setActive] = useState<number | null>(null);
  const costs = missions.map((m) => m.costUsd);
  const max = Math.max(...costs, 0.0001);
  const mid = median(costs);
  const plotW = W - LEFT - RIGHT;
  const plotH = H - TOP - BOTTOM;
  const slot = plotW / Math.max(missions.length, 1);
  const barW = Math.max(4, Math.min(34, slot * 0.64));
  const y = (v: number) => TOP + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const shown = active !== null ? missions[active] : null;

  return (
    <div className={styles.chartWrap}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.chart}
        role="group"
        aria-label={`Cost per mission, last ${missions.length} finished missions. Median ${mid === null ? "none" : formatUsd(mid)}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className={styles.gridLine} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className={styles.axisText}>
              {formatUsd(t)}
            </text>
          </g>
        ))}
        {missions.map((m, i) => {
          const x = LEFT + slot * i + (slot - barW) / 2;
          const h = Math.max(m.costUsd === 0 ? 2 : 3, (m.costUsd / max) * plotH);
          const color = missionStatusColor[m.status];
          return (
            <Link
              key={m.id}
              href={`/ops/${m.id}`}
              aria-label={`${m.title}: ${formatUsd(m.costUsd)}, ${MISSION_STATUS_LABELS[m.status]}${m.isDemo ? ", demo" : ""}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className={styles.barLink}
            >
              <rect x={x - 2} y={TOP} width={barW + 4} height={plotH} fill="transparent" />
              <rect
                x={x}
                y={TOP + plotH - h}
                width={barW}
                height={h}
                rx={3}
                fill={m.isDemo ? "transparent" : color}
                stroke={color}
                strokeWidth={m.isDemo ? 1.5 : 0}
                strokeDasharray={m.isDemo ? "3 2" : undefined}
                opacity={active === null || active === i ? 1 : 0.45}
                className={styles.bar}
              />
            </Link>
          );
        })}
        {mid !== null && (
          <g pointerEvents="none">
            <line x1={LEFT} x2={W - RIGHT} y1={y(mid)} y2={y(mid)} className={styles.medianLine} />
            <text x={LEFT + 6} y={y(mid) - 5} textAnchor="start" className={styles.medianText}>
              median {formatUsd(mid)}
            </text>
          </g>
        )}
      </svg>
      <p className={styles.chartReadout} aria-live="polite">
        {shown
          ? `${shown.title} · ${formatUsd(shown.costUsd)} · ${MISSION_STATUS_LABELS[shown.status]}${shown.isDemo ? " · demo run" : ""}`
          : "Hover or tab to a bar for the mission. Hollow dashed bars are demo runs ($0)."}
      </p>
      <table className={styles.sr}>
        <caption>Cost per finished mission, oldest first</caption>
        <tbody>
          {missions.map((m) => (
            <tr key={m.id}>
              <th scope="row">{m.title}</th>
              <td>{formatUsd(m.costUsd)}</td>
              <td>{MISSION_STATUS_LABELS[m.status]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
