"use client";
// The replay page. One fetch of the bundle, then everything is computed from replay time t (ms on the
// compressed timeline). No polling, no model calls.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  REPLAY_DEFAULT_SPEED,
  REPLAY_TEXT,
  replayApiPath,
  replayRealLengthText,
  replaySkippedText,
  replayTruncatedText,
  type ReplayBundle,
  type ReplaySpeed,
} from "@/lib/contracts/replay";
import { FINISHED_STATUSES, type OpsErrorResponse } from "@/lib/contracts/ops";
import { advance, buildTimeline, formatDuration, visibleCount } from "@/lib/replay/timeline";
import { placePin } from "@/lib/replay/cities";
import { pinsAt } from "@/lib/replay/pins";
import ReplayControls from "@/components/ReplayControls";
import ReplayFeed from "@/components/ReplayFeed";
import ReplayMap from "@/components/ReplayMap";
import StatusBadge from "@/components/StatusBadge";
import { opsVars } from "../../vars";
import styles from "../../ops.module.css";
import layout from "./replay.module.css";

// Keyed by id, so moving to another mission starts with fresh bundle, t and problem.
export default function ReplayView() {
  const { id } = useParams<{ id: string }>();
  return <ReplayBody key={id} id={id} />;
}

function ReplayBody({ id }: { id: string }) {
  const [bundle, setBundle] = useState<ReplayBundle | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<ReplaySpeed>(REPLAY_DEFAULT_SPEED);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(replayApiPath(id), { cache: "no-store", signal: controller.signal });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as OpsErrorResponse | null;
          if (!cancelled) setProblem(err?.message ?? `Could not load the replay (${res.status}).`);
          return;
        }
        const data = (await res.json()) as ReplayBundle;
        if (!cancelled) setBundle(data);
      } catch {
        if (!cancelled) setProblem("Could not reach the server.");
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id]);

  const timeline = useMemo(() => (bundle ? buildTimeline(bundle.events) : null), [bundle]);
  const placed = useMemo(() => (bundle ? bundle.pins.map(placePin) : []), [bundle]);
  const durationMs = timeline?.durationMs ?? 0;

  // tRef mirrors t so the animation loop reads the latest value; only handlers and the loop write it.
  const tRef = useRef(0);
  const moveTo = (v: number) => {
    tRef.current = v;
    setT(v);
  };

  // The clock: one animation frame loop while playing. Stops at the end.
  useEffect(() => {
    if (!playing || !timeline) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const dt = last === null ? 0 : Math.min(now - last, 100); // a hidden tab must not jump to the end
      last = now;
      const next = advance(tRef.current, dt, speed, timeline.durationMs);
      tRef.current = next;
      setT(next);
      if (next >= timeline.durationMs) setPlaying(false);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, timeline]);

  const onPlayPause = () => {
    if (!playing && t >= durationMs) moveTo(0); // play at the end starts again
    setPlaying((p) => !p);
  };
  const onRestart = () => {
    moveTo(0);
    setPlaying(true);
  };

  // Pin states only change when the number of shown events changes, so compute them then, not every frame.
  const shownCount = timeline ? visibleCount(timeline, t) : 0;
  const mapPins = useMemo(() => {
    if (!bundle || !timeline) return [];
    const atShown = shownCount === 0 ? -1 : timeline.replayMs[shownCount - 1]; // a t that shows exactly shownCount events
    const stateOf = new Map(pinsAt(bundle.pins, timeline, atShown).map((s) => [s.findingId, s.state]));
    return placed.map((pin) => ({ pin, state: stateOf.get(pin.findingId) ?? "hidden" }));
  }, [bundle, timeline, placed, shownCount]);
  const shownEvents = bundle ? bundle.events.slice(0, shownCount) : [];

  return (
    <main className={styles.page} style={opsVars}>
      <p className={styles.note}>
        <Link className={styles.link} href={`/ops/${encodeURIComponent(id)}`}>
          Back to mission
        </Link>
      </p>
      {problem && (
        <p role="alert" className={styles.error}>
          {problem}
        </p>
      )}
      {!bundle && !problem && <p className={styles.note}>Loading.</p>}
      {bundle && timeline && (
        <>
          <h1 className={styles.h1} data-testid="replay-title">
            {REPLAY_TEXT.title}: {bundle.mission.title}
          </h1>
          <div className={styles.facts}>
            <StatusBadge status={bundle.mission.status} />
            <span>Cost ${bundle.mission.costUsd.toFixed(4)}</span>
          </div>
          <p className={styles.note} data-testid="replay-no-model">
            {REPLAY_TEXT.noModelCalls}
          </p>
          {!FINISHED_STATUSES.includes(bundle.mission.status) && (
            <p className={styles.warn} data-testid="replay-not-finished">
              {REPLAY_TEXT.notFinished}
            </p>
          )}
          {bundle.events.length === 0 ? (
            <p className={styles.warn} data-testid="replay-no-events">
              {REPLAY_TEXT.noEvents}
            </p>
          ) : (
            <>
              <p className={styles.note} data-testid="replay-skipped">
                {replaySkippedText(formatDuration(timeline.skippedMs))}
              </p>
              <p className={styles.note} data-testid="replay-real-length">
                {replayRealLengthText(formatDuration(timeline.realDurationMs))}
              </p>
              {bundle.truncated && (
                <p className={styles.warn} data-testid="replay-truncated">
                  {replayTruncatedText(bundle.events.length, bundle.totalEvents)}
                </p>
              )}
              <ReplayControls
                playing={playing}
                speed={speed}
                t={t}
                durationMs={durationMs}
                onPlayPause={onPlayPause}
                onRestart={onRestart}
                onSpeed={setSpeed}
                onSeek={moveTo}
              />
              <p className={styles.note} data-testid="replay-position">
                {shownEvents.length} of {bundle.events.length} events shown
              </p>
              <div className={layout.grid}>
                <ReplayMap pins={mapPins} />
                <ReplayFeed events={shownEvents} />
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
