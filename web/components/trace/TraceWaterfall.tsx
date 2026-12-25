"use client";
import { useMemo, useState } from "react";
import { axisTicks, buildWaterfall, formatSpan } from "@/lib/trace/trace";
import type { TraceMark, TraceModel, WaterfallBar } from "@/lib/trace/trace";
import { errorColor, nthOfLabel, roleColor } from "./traceColors";
import styles from "./trace.module.css";

export type TraceWaterfallProps = { trace: TraceModel; t: number; onSeek: (ms: number) => void };

const W = 1200;
const GUTTER = 118;
const RIGHT = 16;
const PLOT = W - GUTTER - RIGHT;
const ROW_H = 30;
const LANE_PAD = 8;
const AXIS_H = 26;
const MIN_W = 2.5;

function MarkShape({ kind, x, y, live }: { kind: TraceMark["kind"]; x: number; y: number; live: boolean }) {
  const o = live ? 1 : 0.18;
  if (kind === "model") return <circle cx={x} cy={y} r={2.4} fill="var(--foreground)" opacity={o} />;
  if (kind === "handoff") return <path d={`M${x} ${y - 4.5}L${x + 4.5} ${y}L${x} ${y + 4.5}L${x - 4.5} ${y}Z`} fill="var(--foreground)" opacity={o} />;
  if (kind === "finding") return <rect x={x - 2.6} y={y - 2.6} width={5.2} height={5.2} fill="none" stroke="var(--foreground)" strokeWidth={1.4} opacity={o} />;
  if (kind === "approval") return <circle cx={x} cy={y} r={4} fill="none" stroke="var(--foreground)" strokeWidth={1.6} opacity={o} />;
  return (
    <path d={`M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x + 4} ${y - 4}L${x - 4} ${y + 4}`} stroke={errorColor} strokeWidth={2.2} strokeLinecap="round" opacity={live ? 1 : 0.25} />
  );
}

export default function TraceWaterfall({ trace, t, onSeek }: TraceWaterfallProps) {
  const wf = useMemo(() => buildWaterfall(trace), [trace]);
  const [info, setInfo] = useState<string | null>(null);
  const dur = Math.max(wf.durationMs, 1);
  const x = (ms: number) => GUTTER + (Math.min(Math.max(ms, 0), dur) / dur) * PLOT;
  const ticks = axisTicks(wf.durationMs);

  const lanes = wf.lanes.map((lane, i) => {
    const before = wf.lanes.slice(0, i).reduce((n, l) => n + l.rows.length * ROW_H + LANE_PAD * 2, 0);
    return { lane, top: AXIS_H + before, height: lane.rows.length * ROW_H + LANE_PAD * 2 };
  });
  const H = AXIS_H + wf.lanes.reduce((n, l) => n + l.rows.length * ROW_H + LANE_PAD * 2, 0) + 6;

  const describe = (bar: WaterfallBar) =>
    `${bar.label}: ${formatSpan(bar.realDurationMs)}, ${bar.tools.length} tool calls, ${bar.marks.filter((m) => m.kind === "model").length} model calls`;

  return (
    <div data-testid="trace-waterfall">
      <svg
        className={styles.svg}
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label="Waterfall: one lane per agent on a shared time axis"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          if (px >= GUTTER && px <= W - RIGHT) onSeek(((px - GUTTER) / PLOT) * dur);
        }}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={x(tick)} x2={x(tick)} y1={AXIS_H - 4} y2={H} stroke="var(--edge)" strokeWidth={1} />
            <text x={x(tick)} y={14} fontSize={10.5} textAnchor="middle" className={styles.axisText}>
              {formatSpan(tick)}
            </text>
          </g>
        ))}
        {lanes.map(({ lane, top, height }, li) => (
          <g key={lane.agent}>
            {li % 2 === 0 && <rect x={0} y={top} width={W} height={height} fill="var(--foreground)" opacity={0.035} />}
            <line x1={0} x2={W} y1={top} y2={top} stroke="var(--edge)" />
            <circle cx={14} cy={top + height / 2} r={4.5} fill={roleColor(lane.agent)} stroke="rgba(0,0,0,0.3)" strokeWidth={0.8} />
            <text x={26} y={top + height / 2 + 4} className={styles.laneLabel}>
              {lane.label}
            </text>
            {lane.rows.map((row, ri) =>
              row.bars.map((bar) => {
                const color = roleColor(lane.agent, nthOfLabel(bar.label));
                const by = top + LANE_PAD + ri * ROW_H;
                const started = t >= bar.startMs;
                const endMs = bar.endMs ?? wf.durationMs;
                const x0 = x(bar.startMs);
                const x1 = Math.max(x(endMs), x0 + MIN_W);
                const liveEnd = Math.max(Math.min(x(Math.min(endMs, t)), x1), x0 + (started ? MIN_W : 0));
                const hasError = bar.errorMs !== null && bar.errorMs <= t;
                return (
                  <g
                    key={bar.stepKey}
                    tabIndex={0}
                    role="img"
                    aria-label={describe(bar)}
                    className={styles.svgFocus}
                    data-testid={`trace-bar-${bar.stepKey}`}
                    data-started={started}
                    onFocus={() => setInfo(describe(bar))}
                    onMouseEnter={() => setInfo(describe(bar))}
                    onBlur={() => setInfo(null)}
                    onMouseLeave={() => setInfo(null)}
                  >
                    <title>{describe(bar)}</title>
                    <rect x={x0} y={by + 2} width={x1 - x0} height={ROW_H - 12} rx={3} fill={color} opacity={0.16} stroke={color} strokeOpacity={0.5} />
                    {started && <rect x={x0} y={by + 2} width={Math.max(liveEnd - x0, 0)} height={ROW_H - 12} rx={3} fill={color} opacity={0.55} stroke={hasError ? errorColor : "none"} strokeWidth={1.5} />}
                    {bar.tools.map((tool, ti) => {
                      const tx0 = x(tool.startMs);
                      const tx1 = Math.max(x(tool.endMs ?? Math.min(t, endMs)), tx0 + MIN_W);
                      const on = t >= tool.startMs;
                      const tEnd = Math.max(Math.min(tx1, x(t)), tx0 + MIN_W);
                      const errored = tool.errorMs !== null && tool.errorMs <= t;
                      return (
                        <rect
                          key={ti}
                          x={tx0}
                          y={by + 5}
                          width={on ? tEnd - tx0 : tx1 - tx0}
                          height={ROW_H - 18}
                          rx={1.5}
                          fill={errored ? errorColor : "var(--foreground)"}
                          opacity={on ? 0.85 : 0.12}
                        >
                          <title>{`${tool.tool}: ${formatSpan(tool.realDurationMs)}`}</title>
                        </rect>
                      );
                    })}
                    {bar.marks.map((m) => (
                      <MarkShape key={m.eventIndex} kind={m.kind} x={x(m.ms)} y={by + ROW_H - 6} live={t >= m.ms} />
                    ))}
                  </g>
                );
              }),
            )}
          </g>
        ))}
        <line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke="var(--edge)" />
        <g data-testid="trace-cursor" data-ms={Math.round(t)} pointerEvents="none">
          <line x1={x(t)} x2={x(t)} y1={AXIS_H - 6} y2={H} stroke="var(--t-accent)" strokeWidth={1.5} />
          <path d={`M${x(t) - 5} ${AXIS_H - 12}L${x(t) + 5} ${AXIS_H - 12}L${x(t)} ${AXIS_H - 5}Z`} fill="var(--t-accent)" />
        </g>
      </svg>
      <div className={styles.info} aria-live="off">
        {info ? <b>{info}</b> : "Click the chart to jump there, or use the time slider. Hover or focus a bar for details."}
      </div>
      <div className={styles.legend} role="group" aria-label="Legend">
        <span>
          <svg viewBox="0 0 14 14"><rect x="1" y="4" width="12" height="6" rx="2" fill="currentColor" opacity="0.5" /></svg>
          Agent step
        </span>
        <span>
          <svg viewBox="0 0 14 14"><rect x="1" y="5" width="12" height="4" rx="1" fill="var(--foreground)" opacity="0.85" /></svg>
          Tool call
        </span>
        <span>
          <svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="2.6" fill="var(--foreground)" /></svg>
          Model call
        </span>
        <span>
          <svg viewBox="0 0 14 14"><path d="M7 2L12 7L7 12L2 7Z" fill="var(--foreground)" /></svg>
          Hand-off
        </span>
        <span>
          <svg viewBox="0 0 14 14"><rect x="4" y="4" width="6" height="6" fill="none" stroke="var(--foreground)" strokeWidth="1.5" /></svg>
          Finding
        </span>
        <span>
          <svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="4" fill="none" stroke="var(--foreground)" strokeWidth="1.6" /></svg>
          Approval
        </span>
        <span>
          <svg viewBox="0 0 14 14"><path d="M3 3L11 11M11 3L3 11" stroke={errorColor} strokeWidth="2.2" strokeLinecap="round" /></svg>
          Error (red)
        </span>
      </div>
    </div>
  );
}
