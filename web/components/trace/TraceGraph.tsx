"use client";
import { useMemo } from "react";
import { buildGraph, groupState } from "@/lib/trace/trace";
import type { GraphEdge, GraphMode, GraphNode, TraceEventInput, TraceModel } from "@/lib/trace/trace";
import { errorColor, nthOfLabel, roleColor, STATE_TEXT } from "./traceColors";
import styles from "./trace.module.css";

export type TraceGraphProps = {
  trace: TraceModel;
  events: readonly TraceEventInput[];
  t: number;
  mode: GraphMode;
  onMode: (mode: GraphMode) => void;
};

const W = 1200;
const H = 340;
const NODE_W = 94;
const NODE_H = 46;
const ROW_GAP = 60;
const LEFT = 70;
const RIGHT = 70;
const FIRST_GAP = 0.7;
const MID = 195;

function place(node: GraphNode, cols: number) {
  const span = (W - LEFT - RIGHT) / Math.max(cols - 1 + FIRST_GAP, 1);
  return { x: LEFT + (node.col + (node.col >= 1 ? FIRST_GAP : 0)) * span, y: MID + (node.row - (node.rows - 1) / 2) * ROW_GAP };
}

function edgePath(a: { x: number; y: number }, b: { x: number; y: number }, ca: number, cb: number) {
  const dir = cb - ca;
  if (dir === 1) {
    const x0 = a.x + NODE_W / 2;
    const x1 = b.x - NODE_W / 2;
    const y0 = a.y - 9;
    const y1 = b.y - 9;
    const mx = (x0 + x1) / 2;
    return { d: `M${x0} ${y0}C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`, lx: mx, ly: (y0 + y1) / 2 };
  }
  if (dir === -1) {
    const x0 = a.x - NODE_W / 2;
    const x1 = b.x + NODE_W / 2;
    const y0 = a.y + 9;
    const y1 = b.y + 9;
    const mx = (x0 + x1) / 2;
    return { d: `M${x0} ${y0}C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`, lx: mx, ly: (y0 + y1) / 2 };
  }
  const up = dir > 0;
  const bow = 46 + 20 * Math.abs(dir);
  const y0 = up ? a.y - NODE_H / 2 : a.y + NODE_H / 2;
  const y1 = up ? b.y - NODE_H / 2 : b.y + NODE_H / 2;
  const cy = (up ? Math.min(y0, y1) - bow : Math.max(y0, y1) + bow);
  const x0 = a.x + (up ? 8 : -8);
  const x1 = b.x + (up ? -8 : 8);
  return { d: `M${x0} ${y0}C${x0} ${cy} ${x1} ${cy} ${x1} ${y1}`, lx: (x0 + x1) / 2, ly: (y0 + y1) / 2 + (cy - (y0 + y1) / 2) * 0.75 };
}

export default function TraceGraph({ trace, events, t, mode, onMode }: TraceGraphProps) {
  const graph = useMemo(() => buildGraph(trace, events, mode), [trace, events, mode]);
  const pos = useMemo(() => new Map(graph.nodes.map((n) => [n.id, { ...place(n, graph.cols), node: n }])), [graph]);
  const latest = graph.edges.filter((e) => e.atMs <= t).at(-1);

  const stateOf = (n: GraphNode) => groupState(n.members, t);
  const seen = (n: GraphNode) => n.members.filter((m) => t >= m.startMs).length;
  const label = (e: GraphEdge) => `${pos.get(e.from)?.node.label ?? e.from} to ${pos.get(e.to)?.node.label ?? e.to}`;

  return (
    <div data-testid="trace-graph" data-mode={mode}>
      <div style={{ padding: "8px 10px 0" }}>
        <div className={styles.toggle} role="group" aria-label="Graph detail">
          <button type="button" aria-pressed={mode === "aggregated"} data-testid="trace-graph-aggregated" onClick={() => onMode("aggregated")}>
            Aggregated
          </button>
          <button type="button" aria-pressed={mode === "expanded"} data-testid="trace-graph-expanded" onClick={() => onMode("expanded")}>
            Expanded
          </button>
        </div>
        <span className={styles.dim} style={{ marginLeft: 10 }}>
          {mode === "aggregated" ? "Repeated steps are merged into one node with a count." : "Every step is its own node."}
        </span>
      </div>
      <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Graph of agents and hand-offs in order">
        <defs>
          <marker id="trace-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10Z" fill="context-stroke" />
          </marker>
        </defs>
        {graph.edges.map((e) => {
          const a = pos.get(e.from);
          const b = pos.get(e.to);
          if (!a || !b) return null;
          const { d, lx, ly } = edgePath(a, b, a.node.col, b.node.col);
          const on = e.atMs <= t;
          const color = roleColor(b.node.agent, nthOfLabel(b.node.label));
          const isLatest = latest?.id === e.id;
          return (
            <g key={e.id} data-testid={`trace-edge-${e.id}`} data-on={on} opacity={on ? 1 : 0.14}>
              <path d={d} fill="none" stroke={color} strokeWidth={isLatest ? 3 : 1.8} strokeDasharray={e.kind === "dispatch" ? "5 4" : undefined} markerEnd="url(#trace-arrow)" />
              <g transform={`translate(${lx} ${ly})`}>
                <rect x={e.count > 1 ? -20 : -9} y={-9} width={e.count > 1 ? 40 : 18} height={18} rx={9} fill="var(--background)" stroke={color} />
                <text x={0} y={4} fontSize={10.5} textAnchor="middle" fontWeight={600}>
                  {e.count > 1 ? `${e.order} ×${e.count}` : e.order}
                </text>
              </g>
              <title>{`${e.order}. ${label(e)}${e.count > 1 ? `, ${e.count} times` : ""}`}</title>
            </g>
          );
        })}
        {graph.nodes.map((n) => {
          const p = pos.get(n.id);
          if (!p) return null;
          const state = stateOf(n);
          const color = roleColor(n.agent, nthOfLabel(n.label));
          const started = seen(n);
          const sub =
            mode === "aggregated" && n.count > 1 ? `${started}/${n.count} · ${STATE_TEXT[state]}` : STATE_TEXT[state];
          const attempt = mode === "expanded" ? trace.steps.find((s) => s.key === n.id)?.attempt : undefined;
          const suffix = ` (attempt ${attempt})`;
          const retried = n.label.endsWith(suffix);
          return (
            <g
              key={n.id}
              tabIndex={0}
              role="img"
              aria-label={`${n.label}${n.count > 1 ? ` x${n.count}` : ""}: ${sub}`}
              className={styles.svgFocus}
              data-testid={`trace-node-${n.id}`}
              data-state={state}
            >
              {state === "running" && (
                <rect className={styles.nodeRun} x={p.x - NODE_W / 2} y={p.y - NODE_H / 2} width={NODE_W} height={NODE_H} rx={9} fill="none" stroke={color} strokeWidth={2} />
              )}
              <rect
                x={p.x - NODE_W / 2}
                y={p.y - NODE_H / 2}
                width={NODE_W}
                height={NODE_H}
                rx={9}
                fill={color}
                fillOpacity={state === "done" ? 0.5 : 0.28}
                stroke={state === "error" ? errorColor : color}
                strokeWidth={state === "error" ? 2.5 : 1.2}
                strokeDasharray={state === "pending" ? "4 3" : undefined}
              />
              <text x={p.x} y={p.y - 2} fontSize={12} fontWeight={600} textAnchor="middle">
                {retried ? n.label.slice(0, -suffix.length) : n.label}
              </text>
              <text x={p.x} y={p.y + 13} textAnchor="middle" className={styles.axisText} style={retried ? { fontSize: 9.5 } : undefined}>
                {retried ? `attempt ${attempt}, ${sub}` : sub}
              </text>
              {mode === "aggregated" && n.count > 1 && (
                <g transform={`translate(${p.x + NODE_W / 2 - 4} ${p.y - NODE_H / 2 + 2})`}>
                  <rect x={-14} y={-9} width={28} height={17} rx={8.5} fill="var(--foreground)" />
                  <text x={0} y={3.5} fontSize={10.5} textAnchor="middle" fontWeight={700} style={{ fill: "var(--background)" }}>
                    ×{n.count}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <ol className={styles.order} aria-label="Hand-off order">
        {graph.edges.map((e) => (
          <li key={e.id} data-on={e.atMs <= t}>
            <b>{e.order}.</b> {label(e)}
            {e.count > 1 ? ` ×${e.count}` : ""}
          </li>
        ))}
      </ol>
    </div>
  );
}
