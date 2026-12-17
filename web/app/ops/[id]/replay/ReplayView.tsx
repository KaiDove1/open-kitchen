"use client";
// The replay page. One fetch of the bundle, then everything is computed from replay time t (ms on the
// compressed timeline). No polling, no model calls.
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  REPLAY_DEFAULT_SPEED,
  REPLAY_VIEWS,
  REPLAY_VIEW_PARAM,
  parseReplayView,
  REPLAY_TEXT,
  replayApiPath,
  replayRealLengthText,
  replaySkippedText,
  replayTruncatedText,
  type ReplayBundle,
  type ReplaySpeed,
  type ReplayView as ReplayViewName,
} from "@/lib/contracts/replay";
import { CAFE_TEXT, CAFE_TEST_IDS, type CafeRole } from "@/lib/contracts/cafe";
import { cafeReplayColor, palette } from "@/lib/theme";
import { FINISHED_STATUSES, type OpsErrorResponse } from "@/lib/contracts/ops";
import { advance, buildTimeline, formatDuration, visibleCount } from "@/lib/replay/timeline";
import { placePin } from "@/lib/replay/cities";
import { pinsAt } from "@/lib/replay/pins";
import { buildCafeTimeline, cafeFrameAt, characterEvents } from "@/lib/cafe/cafeTimeline";
import AgentReplayPanel from "@/components/AgentReplayPanel";
import CafeStaffList from "@/components/CafeStaffList";
import CafeReplayView from "@/app/cafe/CafeReplayView";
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
  const searchParams = useSearchParams();
  // The starting view comes from ?view= once; after that the toggle owns it.
  const [view, setView] = useState<ReplayViewName>(() => parseReplayView(searchParams.get(REPLAY_VIEW_PARAM)));
  const [selected, setSelected] = useState<CafeRole | null>(null);
  const showStats = searchParams.has("stats");
  const onSelect = useCallback((role: CafeRole) => setSelected(role), []);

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
  // Cafe frames: built only in the cafe view; rebuilt when the speed changes; the frame changes only per event.
  const inCafe = view === "cafe";
  const cafe = useMemo(
    () => (inCafe && bundle && timeline ? buildCafeTimeline(bundle, timeline, speed) : null),
    [inCafe, bundle, timeline, speed],
  );
  const frame = useMemo(() => {
    if (!cafe) return null;
    const atShown = shownCount === 0 ? -1 : cafe.replayMs[shownCount - 1];
    return cafeFrameAt(cafe, atShown);
  }, [cafe, shownCount]);
  const selectedCharacter = frame && selected ? (frame.characters.find((c) => c.role === selected) ?? null) : null;
  const onClose = useCallback(() => setSelected(null), []);
  const panelShown = frame?.shownCount ?? 0;
  const panelEvents = useMemo(
    () => (cafe && bundle && selected ? characterEvents(cafe, bundle.events, selected, panelShown) : []),
    [cafe, bundle, selected, panelShown],
  );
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
          <div className={layout.toggle} style={{ "--on-accent": palette.paper } as React.CSSProperties} role="group" aria-label={CAFE_TEXT.viewToggleLabel} data-testid={CAFE_TEST_IDS.viewToggle}>
            {REPLAY_VIEWS.map((v) => (
              <button key={v} type="button" className={layout.toggleButton} aria-pressed={view === v} onClick={() => setView(v)}>
                {v === "cafe" ? CAFE_TEXT.cafeView : CAFE_TEXT.opsView}
              </button>
            ))}
          </div>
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
              {view === "ops" || !frame || !cafe ? (
                <div className={layout.grid}>
                  <ReplayMap pins={mapPins} />
                  <ReplayFeed events={shownEvents} />
                </div>
              ) : (
                <>
                  <p className={styles.note}>{CAFE_TEXT.wallMapNote}</p>
                  <div
                    className={layout.grid}
                    style={
                      { "--cafe-selected": cafeReplayColor.selected, "--cafe-error": cafeReplayColor.error } as React.CSSProperties
                    }
                  >
                    <div className={layout.room}>
                      <CafeReplayView
                        frame={frame}
                        tRef={tRef}
                        speed={speed}
                        selected={selected}
                        onSelect={onSelect}
                        showStats={showStats}
                      />
                    </div>
                    <div>
                      <CafeStaffList characters={frame.characters} handoff={frame.handoff} selected={selected} onSelect={onSelect} />
                      {selectedCharacter && (
                        <AgentReplayPanel
                          character={selectedCharacter}
                          events={panelEvents}
                          onClose={onClose}
                        />
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
