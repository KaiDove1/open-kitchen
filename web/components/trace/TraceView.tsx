"use client";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import type { ReplayBundle } from "@/lib/contracts/replay";
import { buildTrace, formatSpan } from "@/lib/trace/trace";
import type { GraphMode } from "@/lib/trace/trace";
import { cafeReplayColor, palette } from "@/lib/theme";
import TraceTree from "./TraceTree";
import TraceWaterfall from "./TraceWaterfall";
import TraceGraph from "./TraceGraph";
import TraceScrubber from "./TraceScrubber";
import styles from "./trace.module.css";

export const TRACE_TABS = [
  { id: "tree", label: "Tree" },
  { id: "timeline", label: "Timeline" },
  { id: "graph", label: "Graph" },
] as const;
export type TraceTabId = (typeof TRACE_TABS)[number]["id"];

export type TraceViewProps = {
  bundle: ReplayBundle;
  initialTab?: TraceTabId;
  initialMode?: GraphMode;
  initialEvent?: number | null;
};

function subscribeNever() {
  return () => {};
}

const vars = { "--t-error": cafeReplayColor.error, "--t-accent": palette.accent } as CSSProperties;

export default function TraceView({ bundle, initialTab = "tree", initialMode = "aggregated", initialEvent = null }: TraceViewProps) {
  const events = bundle.events;
  const trace = useMemo(() => buildTrace(events), [events]);
  const last = Math.max(events.length - 1, 0);
  const [tab, setTab] = useState<TraceTabId>(initialTab);
  const [mode, setMode] = useState<GraphMode>(initialMode);
  const [index, setIndex] = useState(initialEvent === null ? last : Math.min(Math.max(initialEvent - 1, 0), last));
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const t = trace.timeline.replayMs[index] ?? 0;
  const onIndex = useCallback((i: number) => setIndex(i), []);
  const onSeek = useCallback(
    (ms: number) => {
      const a = trace.timeline.replayMs;
      let lo = 0;
      let hi = a.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (a[mid] <= ms) lo = mid;
        else hi = mid - 1;
      }
      setIndex(lo);
    },
    [trace],
  );

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const at = TRACE_TABS.findIndex((x) => x.id === tab);
    let next = at;
    if (e.key === "ArrowRight") next = (at + 1) % TRACE_TABS.length;
    else if (e.key === "ArrowLeft") next = (at + TRACE_TABS.length - 1) % TRACE_TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TRACE_TABS.length - 1;
    else return;
    e.preventDefault();
    setTab(TRACE_TABS[next].id);
    tabRefs.current[TRACE_TABS[next].id]?.focus();
  };

  const m = bundle.mission;
  const real = trace.timeline.realDurationMs;
  const errors = trace.steps.reduce((n, s) => n + s.errors, 0);

  return (
    <div className={styles.root} style={vars} data-testid="trace-view" data-tab={tab} data-hydrated={hydrated}>
      <div className={styles.header}>
        <h1 className={styles.title}>{m.title}</h1>
        <div className={styles.facts}>
          <span>
            <b>{events.length}</b> events
          </span>
          <span>
            <b>{trace.steps.length}</b> steps
          </span>
          <span>
            <b>{trace.steps.reduce((n, s) => n + s.toolCalls, 0)}</b> tool calls
          </span>
          <span>
            <b>{trace.steps.reduce((n, s) => n + s.modelCalls, 0)}</b> model calls
          </span>
          <span>
            <b>{errors}</b> errors
          </span>
          <span>
            Cost <b>${m.costUsd.toFixed(2)}</b>
          </span>
          <span>
            Replay axis <b>{formatSpan(trace.timeline.durationMs)}</b> (real {formatSpan(real)}, waits over 10 s shortened)
          </span>
        </div>
      </div>
      <p className={styles.note}>
        One run, three views of the same {events.length} event rows. Move the slider to see the state at any moment in all three. Tokens are not in
        the public demo bundle, so that column stays empty; the demo model is a scripted stand-in that costs $0.
      </p>

      <div className={styles.bar}>
        <div className={styles.tabs} role="tablist" aria-label="Trace views">
          {TRACE_TABS.map((x) => (
            <button
              key={x.id}
              ref={(el) => {
                tabRefs.current[x.id] = el;
              }}
              type="button"
              role="tab"
              id={`trace-tab-${x.id}`}
              aria-selected={tab === x.id}
              aria-controls={`trace-panel-${x.id}`}
              tabIndex={tab === x.id ? 0 : -1}
              className={styles.tab}
              data-testid={`trace-tab-${x.id}`}
              onClick={() => setTab(x.id)}
              onKeyDown={onTabKey}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className={styles.panel}
        role="tabpanel"
        id={`trace-panel-${tab}`}
        aria-labelledby={`trace-tab-${tab}`}
        data-testid={`trace-panel-${tab}`}
      >
        {tab === "tree" && <TraceTree trace={trace} t={t} missionCostUsd={m.costUsd} />}
        {tab === "timeline" && <TraceWaterfall trace={trace} t={t} onSeek={onSeek} />}
        {tab === "graph" && <TraceGraph trace={trace} events={events} t={t} mode={mode} onMode={setMode} />}
      </div>

      <TraceScrubber trace={trace} events={events} index={index} onIndex={onIndex} />
    </div>
  );
}
