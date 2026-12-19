"use client";
import { useEffect, useRef, useState } from "react";
import { agentLabel, formatSpan, indexAtMs } from "@/lib/trace/trace";
import type { TraceModel } from "@/lib/trace/trace";
import type { TraceEventInput } from "@/lib/trace/trace";
import styles from "./trace.module.css";

export type TraceScrubberProps = {
  trace: TraceModel;
  events: readonly TraceEventInput[];
  index: number;
  onIndex: (index: number) => void;
};

const PLAY_SPEED = 4;
const TICK_MS = 50;

export default function TraceScrubber({ trace, events, index, onIndex }: TraceScrubberProps) {
  const last = Math.max(events.length - 1, 0);
  const replayMs = trace.timeline.replayMs;
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const clock = useRef(0);
  const indexRef = useRef(index);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!playing) return;
    clock.current = replayMs[indexRef.current] ?? 0;
    const id = window.setInterval(() => {
      clock.current += TICK_MS * PLAY_SPEED;
      const next = indexAtMs(replayMs, clock.current);
      onIndex(next);
      if (next >= last) setPlaying(false);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, replayMs, last, onIndex]);

  const e = events[index];
  const t = replayMs[index] ?? 0;
  const valueText = e ? `${formatSpan(t)}, event ${index + 1} of ${events.length}: ${agentLabel(e.agent)}, ${e.summary}` : "no events";

  return (
    <section className={styles.scrubber} aria-label="Time scrubber" data-testid="trace-scrubber">
      <div className={styles.scrubRow}>
        <button
          type="button"
          className={styles.btn}
          data-testid="trace-play"
          disabled={reduced}
          title={reduced ? "Autoplay is off because reduced motion is on. Use the slider or the step buttons." : undefined}
          aria-pressed={playing}
          onClick={() => {
            if (!playing && index >= last) onIndex(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className={styles.btn} aria-label="First event" onClick={() => { setPlaying(false); onIndex(0); }}>
          «
        </button>
        <button type="button" className={styles.btn} aria-label="Previous event" data-testid="trace-prev" onClick={() => { setPlaying(false); onIndex(Math.max(index - 1, 0)); }}>
          ‹
        </button>
        <input
          className={styles.slider}
          type="range"
          min={0}
          max={last}
          step={1}
          value={index}
          aria-label="Time in the mission, event by event"
          aria-valuetext={valueText}
          data-testid="trace-slider"
          onChange={(ev) => { setPlaying(false); onIndex(Number(ev.target.value)); }}
        />
        <button type="button" className={styles.btn} aria-label="Next event" data-testid="trace-next" onClick={() => { setPlaying(false); onIndex(Math.min(index + 1, last)); }}>
          ›
        </button>
        <button type="button" className={styles.btn} aria-label="Last event" onClick={() => { setPlaying(false); onIndex(last); }}>
          »
        </button>
      </div>
      <div className={styles.readout} data-testid="trace-readout">
        <span>
          Time <b data-testid="trace-time">{formatSpan(t)}</b> of {formatSpan(trace.timeline.durationMs)}
        </span>
        <span>
          Event <b data-testid="trace-event-number">{index + 1}</b> of {events.length}
        </span>
        {e && (
          <span className={styles.summary}>
            <b>{agentLabel(e.agent)}</b> {e.type.replace("_", " ")}: {e.summary}
          </span>
        )}
      </div>
    </section>
  );
}
