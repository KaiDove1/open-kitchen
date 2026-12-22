"use client";
import { useMemo, useState } from "react";
import { buildTree, flattenTree, formatSpan, spanState } from "@/lib/trace/trace";
import type { TraceModel, TraceTreeNode } from "@/lib/trace/trace";
import { errorColor, nthOfLabel, roleColor, STATE_TEXT } from "./traceColors";
import styles from "./trace.module.css";

export type TraceTreeProps = { trace: TraceModel; t: number; missionCostUsd: number };

function money(value: number | null): string {
  return value === null ? "–" : `$${value.toFixed(2)}`;
}

export default function TraceTree({ trace, t, missionCostUsd }: TraceTreeProps) {
  const tree = useMemo(() => buildTree(trace), [trace]);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set([tree.id]));
  const rows = useMemo(() => flattenTree(tree, expanded), [tree, expanded]);
  const allIds = useMemo(() => {
    const out: string[] = [];
    const walk = (n: TraceTreeNode) => {
      if (n.children.length > 0) out.push(n.id);
      n.children.forEach(walk);
    };
    walk(tree);
    return out;
  }, [tree]);
  const totalRows = useMemo(() => flattenTree(tree, new Set(allIds)).length, [tree, allIds]);
  const everythingOpen = allIds.every((id) => expanded.has(id));

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div data-testid="trace-tree">
      <div style={{ padding: "8px 10px", display: "flex", gap: 8, alignItems: "center" }}>
        <button
          type="button"
          className={styles.btn}
          data-testid="trace-tree-expand-all"
          onClick={() => setExpanded(everythingOpen ? new Set([tree.id]) : new Set(allIds))}
        >
          {everythingOpen ? "Collapse tool calls" : "Expand all"}
        </button>
        <span className={styles.dim}>{rows.length} of {totalRows} rows shown</span>
      </div>
      <div className={styles.scroll}>
        <table className={styles.table} aria-label="Mission trace as a tree">
          <thead>
            <tr>
              <th scope="col">Step</th>
              <th scope="col">Status</th>
              <th scope="col" className={styles.num}>Start</th>
              <th scope="col" className={styles.num}>Duration</th>
              <th scope="col" className={styles.num}>Events</th>
              <th scope="col" className={styles.num}>Model</th>
              <th scope="col" className={styles.num}>Tools</th>
              <th scope="col" className={styles.num} title="Not in the public demo bundle: replay events carry no token counts.">Tokens</th>
              <th scope="col" className={styles.num}>Cost</th>
              <th scope="col">What</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ node, depth }) => {
              const state = spanState(node.startMs, node.endMs, node.errorMs, t);
              const step = node.kind === "tool" ? null : trace.steps.find((s) => s.key === node.id);
              const color = node.kind === "tool" ? roleColor(node.agent) : roleColor(node.agent, nthOfLabel(node.label));
              const dotColor = state === "error" ? errorColor : color;
              const open = expanded.has(node.id);
              const live = state === "pending" ? null : node.realDurationMs;
              const duration = state === "pending" ? "–" : state === "running" || (node.endMs !== null && node.endMs > t) ? "running" : formatSpan(live);
              return (
                <tr
                  key={node.id}
                  className={`${state === "pending" ? styles.rowPending : ""} ${node.kind === "tool" ? styles.rowTool : ""}`}
                  data-testid={`trace-row-${node.id}`}
                  data-state={state}
                >
                  <td>
                    <div className={styles.name} style={{ paddingLeft: depth * 20 }}>
                      {node.children.length > 0 ? (
                        <button
                          type="button"
                          className={styles.expander}
                          aria-expanded={open}
                          aria-label={`${open ? "Collapse" : "Expand"} ${node.label}`}
                          onClick={() => toggle(node.id)}
                        >
                          {open ? "▾" : "▸"}
                        </button>
                      ) : (
                        <span className={styles.spacer} />
                      )}
                      <span className={styles.dot} style={{ background: dotColor }} />
                      <span className={node.kind === "tool" ? styles.toolName : undefined}>{node.label}</span>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`${styles.pill} ${state === "running" ? styles.running : ""}`}
                      style={{ ["--c" as string]: state === "error" ? errorColor : state === "done" ? "#16a34a" : state === "running" ? "#ea580c" : "#9ca3af" }}
                    >
                      {STATE_TEXT[state]}
                    </span>
                  </td>
                  <td className={`${styles.num} ${styles.mono}`}>{formatSpan(trace.timeline.missionMs[nearest(trace, node.startMs)])}</td>
                  <td className={`${styles.num} ${styles.mono}`}>{duration}</td>
                  <td className={`${styles.num} ${styles.mono}`}>{node.eventCount ?? ""}</td>
                  <td className={`${styles.num} ${styles.mono}`}>{step ? step.modelCalls : ""}</td>
                  <td className={`${styles.num} ${styles.mono}`}>{step ? step.toolCalls : ""}</td>
                  <td className={`${styles.num} ${styles.mono} ${styles.dim}`}>{node.kind === "tool" ? "" : node.tokens === null ? "–" : node.tokens}</td>
                  <td className={`${styles.num} ${styles.mono} ${styles.dim}`}>
                    {node.kind === "tool" ? "" : node.kind === "mission" ? money(node.costUsd ?? missionCostUsd) : money(node.costUsd)}
                  </td>
                  <td className={`${styles.detail}`} title={node.detail}>{node.detail}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function nearest(trace: TraceModel, replayMs: number): number {
  const a = trace.timeline.replayMs;
  let lo = 0;
  let hi = a.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < replayMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
