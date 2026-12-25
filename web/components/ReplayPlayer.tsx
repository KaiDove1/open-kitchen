"use client";
// The replay player: clock, view toggle, controls, map, feed, cafe view, staff list and panel for ONE bundle.
// Shared by /ops/[id]/replay (fetched bundle) and /demo (built-in bundle). It never fetches, never links, never
// reads the URL, and imports nothing from web/app/ops/.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  REPLAY_DEFAULT_SPEED,
  REPLAY_VIEWS,
  REPLAY_TEXT,
  replayRealLengthText,
  replaySkippedText,
  replayTruncatedText,
  type ReplayPlayerProps,
  type ReplaySpeed,
  type ReplayView as ReplayViewName,
} from "@/lib/contracts/replay";
import { CAFE_ROLE_LABELS, CAFE_TEXT, CAFE_TEST_IDS, type CafeRole } from "@/lib/contracts/cafe";
import { cafeReplayColor, palette, radius, space } from "@/lib/theme";
import { advance, buildTimeline, formatDuration, visibleCount } from "@/lib/replay/timeline";
import { placePin } from "@/lib/replay/cities";
import { pinsAt } from "@/lib/replay/pins";
import { buildCafeTimeline, cafeFrameAt, characterEvents } from "@/lib/cafe/cafeTimeline";
import {
  cafeCharacterActions,
  cafeDefaultSendDraft,
  type CafeCharacterActionId,
  type CafeCharacterMenuRequest,
} from "@/lib/contracts/cafeMenu";
import { CAFE_APPEARANCE } from "@/lib/cafe/appearance";
import AgentReplayPanel from "@/components/AgentReplayPanel";
import CafeCharacterMenu from "@/components/CafeCharacterMenu";
import CafeLookEditor from "@/components/CafeLookEditor";
import CafeSendDialog from "@/components/CafeSendDialog";
import CafeStaffList from "@/components/CafeStaffList";
import CafeToolbar from "@/components/CafeToolbar";
import { cafeRoleDot, cafeStatusPill } from "@/components/cafeStatus";
import { useCafeArtMode } from "@/components/useCafeArtMode";
import { useCafeLineTint } from "@/components/useCafeLineTint";
import { useCafeLighting } from "@/components/useCafeLighting";
import { useCafeLooks } from "@/components/useCafeLooks";
import CafeReplayView from "@/app/cafe/CafeReplayView";
import ReplayControls from "@/components/ReplayControls";
import ReplayFeed from "@/components/ReplayFeed";
import ReplayMap from "@/components/ReplayMap";
import StatusBadge from "@/components/StatusBadge";
import s from "./ReplayPlayer.module.css";

const vars = {
  "--sp-xs": `${space.xs}px`,
  "--sp-sm": `${space.sm}px`,
  "--sp-md": `${space.md}px`,
  "--sp-lg": `${space.lg}px`,
  "--r-sm": `${radius.sm}px`,
  "--r-md": `${radius.md}px`,
  "--line": palette.line,
  "--muted": "var(--d-text-2)",
  "--accent": "var(--d-accent)",
  "--on-accent": "var(--d-on-accent)",
} as React.CSSProperties;

// The page keys this by mission id, so a new bundle starts with fresh t, speed and selection.
export default function ReplayPlayer({
  bundle,
  initialView,
  showStats,
  showCost,
  statusNote,
  sendActions,
  artOverride,
  titleLevel = 1,
}: ReplayPlayerProps & { titleLevel?: 1 | 2 }) {
  const Title = titleLevel === 1 ? "h1" : "h2";
  const [lighting, toggleLighting] = useCafeLighting();
  const [art, toggleArt] = useCafeArtMode(artOverride ?? null);
  const [tint, toggleTint] = useCafeLineTint();
  const looks = useCafeLooks();
  const [menu, setMenu] = useState<CafeCharacterMenuRequest | null>(null);
  const [sendingRole, setSendingRole] = useState<CafeRole | null>(null);
  const [lookRole, setLookRole] = useState<CafeRole | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const openMenu = useCallback((request: CafeCharacterMenuRequest) => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMenu(request);
  }, []);
  const closeMenu = useCallback(() => setMenu(null), []);
  const restoreFocus = useCallback(() => {
    const target = returnFocusRef.current;
    if (target && document.contains(target)) target.focus();
  }, []);
  const closeSend = useCallback(() => setSendingRole(null), []);
  const sendWasOpen = useRef(false);
  useEffect(() => {
    if (sendingRole) {
      sendWasOpen.current = true;
      return;
    }
    if (!sendWasOpen.current) return;
    sendWasOpen.current = false;
    const frame = requestAnimationFrame(restoreFocus);
    return () => cancelAnimationFrame(frame);
  }, [sendingRole, restoreFocus]);
  const closeLook = useCallback(() => {
    setLookRole(null);
    restoreFocus();
  }, [restoreFocus]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<ReplaySpeed>(REPLAY_DEFAULT_SPEED);
  // The starting view comes from ?view= once; after that the toggle owns it.
  const [view, setView] = useState<ReplayViewName>(initialView);
  const [selected, setSelected] = useState<CafeRole | null>(null);
  const onSelect = useCallback((role: CafeRole) => setSelected(role), []);
  const onMenuAction = useCallback(
    (role: CafeRole, action: CafeCharacterActionId) => {
      if (action === "details") {
        setSelected(role);
        restoreFocus();
      } else if (action === "send_off") setSendingRole(role);
      else setLookRole(role);
    },
    [restoreFocus],
  );

  const timeline = useMemo(() => buildTimeline(bundle.events), [bundle]);
  const placed = useMemo(() => bundle.pins.map(placePin), [bundle]);
  const durationMs = timeline.durationMs;

  // tRef mirrors t so the animation loop reads the latest value; only handlers and the loop write it.
  const tRef = useRef(0);
  const moveTo = (v: number) => {
    tRef.current = v;
    setT(v);
  };

  // The clock: one animation frame loop while playing. Stops at the end.
  useEffect(() => {
    if (!playing) return;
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
  const shownCount = visibleCount(timeline, t);
  const mapPins = useMemo(() => {
    const atShown = shownCount === 0 ? -1 : timeline.replayMs[shownCount - 1]; // a t that shows exactly shownCount events
    const stateOf = new Map(pinsAt(bundle.pins, timeline, atShown).map((s) => [s.findingId, s.state]));
    return placed.map((pin) => ({ pin, state: stateOf.get(pin.findingId) ?? "hidden" }));
  }, [bundle, timeline, placed, shownCount]);
  // Cafe frames: built only in the cafe view; rebuilt when the speed changes; the frame changes only per event.
  const inCafe = view === "cafe";
  const cafe = useMemo(
    () => (inCafe ? buildCafeTimeline(bundle, timeline, speed) : null),
    [inCafe, bundle, timeline, speed],
  );
  const frame = useMemo(() => {
    if (!cafe) return null;
    const atShown = shownCount === 0 ? -1 : cafe.replayMs[shownCount - 1];
    return cafeFrameAt(cafe, atShown);
  }, [cafe, shownCount]);
  const selectedCharacter = frame && selected ? (frame.characters.find((c) => c.role === selected) ?? null) : null;
  const menuCharacter = frame && menu ? (frame.characters.find((c) => c.role === menu.role) ?? null) : null;
  const onClose = useCallback(() => setSelected(null), []);
  const panelShown = frame?.shownCount ?? 0;
  const panelEvents = useMemo(
    () => (cafe && selected ? characterEvents(cafe, bundle.events, selected, panelShown) : []),
    [cafe, bundle, selected, panelShown],
  );
  const shownEvents = bundle.events.slice(0, shownCount);

  return (
    <div style={vars}>
  <Title className={s.h1} data-testid="replay-title">
    {REPLAY_TEXT.title}: {bundle.mission.title}
  </Title>
  <div className={s.facts}>
    <StatusBadge status={bundle.mission.status} />
    {showCost && <span>Cost ${bundle.mission.costUsd.toFixed(4)}</span>}
  </div>
  <p className={s.note} data-testid="replay-no-model">
    {REPLAY_TEXT.noModelCalls}
  </p>
  <div className={s.toggle} role="group" aria-label={CAFE_TEXT.viewToggleLabel} data-testid={CAFE_TEST_IDS.viewToggle}>
    {REPLAY_VIEWS.map((v) => (
      <button key={v} type="button" className={s.toggleButton} aria-pressed={view === v} onClick={() => setView(v)}>
        {v === "cafe" ? CAFE_TEXT.cafeView : CAFE_TEXT.opsView}
      </button>
    ))}
  </div>
  {statusNote && (
  <p className={s.warn} data-testid={statusNote.testId}>
    {statusNote.text}
  </p>
)}
  {bundle.events.length === 0 ? (
    <p className={s.warn} data-testid="replay-no-events">
      {REPLAY_TEXT.noEvents}
    </p>
  ) : (
    <>
      <p className={s.note} data-testid="replay-skipped">
        {replaySkippedText(formatDuration(timeline.skippedMs))}
      </p>
      <p className={s.note} data-testid="replay-real-length">
        {replayRealLengthText(formatDuration(timeline.realDurationMs))}
      </p>
      {bundle.truncated && (
        <p className={s.warn} data-testid="replay-truncated">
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
      <p className={s.note} data-testid="replay-position">
        {shownEvents.length} of {bundle.events.length} events shown
      </p>
      {view === "ops" || !frame || !cafe ? (
        <div className={s.grid}>
          <ReplayMap pins={mapPins} />
          <ReplayFeed events={shownEvents} />
        </div>
      ) : (
        <>
          <p className={s.note}>{CAFE_TEXT.wallMapNote}</p>
          <div
            className={s.grid}
            style={
              { "--cafe-selected": cafeReplayColor.selected, "--cafe-error": cafeReplayColor.error } as React.CSSProperties
            }
          >
            <div className={s.room}>
              <CafeToolbar
                art={art}
                onToggleArt={toggleArt}
                tint={tint}
                onToggleTint={toggleTint}
                lighting={lighting}
                onToggleLighting={toggleLighting}
              />
              <div className={s.roomCanvas}>
              <CafeReplayView
                frame={frame}
                tRef={tRef}
                speed={speed}
                selected={selected}
                onSelect={onSelect}
                showStats={showStats}
                lighting={lighting}
                art={art}
                tint={tint}
                onToggleLighting={toggleLighting}
                onCharacterMenu={openMenu}
                appearanceOverrides={looks.overrides}
              />
              </div>
            </div>
            <div>
              <CafeStaffList
                characters={frame.characters}
                handoff={frame.handoff}
                selected={selected}
                onSelect={onSelect}
                menuFor={menu?.role ?? null}
                onOpenMenu={openMenu}
              />
              {selectedCharacter && (
                <AgentReplayPanel
                  character={selectedCharacter}
                  events={panelEvents}
                  onClose={onClose}
                />
              )}
              {lookRole && (
                <CafeLookEditor
                  key={lookRole}
                  role={lookRole}
                  label={CAFE_ROLE_LABELS[lookRole]}
                  defaults={CAFE_APPEARANCE[lookRole]}
                  override={looks.overrides[lookRole]}
                  onChange={(field, value) => looks.setField(lookRole, field, value)}
                  onReset={() => looks.reset(lookRole)}
                  onClose={closeLook}
                />
              )}
            </div>
          </div>
          {menu && (
            <CafeCharacterMenu
              request={menu}
              label={CAFE_ROLE_LABELS[menu.role]}
              actions={cafeCharacterActions(menu.role, sendActions !== undefined)}
              status={menuCharacter ? cafeStatusPill(menuCharacter) : undefined}
              dotColor={cafeRoleDot(menu.role)}
              onAction={onMenuAction}
              onClose={closeMenu}
            />
          )}
          {sendingRole && sendActions && (
            <CafeSendDialog
              role={sendingRole}
              label={CAFE_ROLE_LABELS[sendingRole]}
              initial={cafeDefaultSendDraft(sendingRole) ?? { kind: "full", request: "" }}
              actions={sendActions}
              onClose={closeSend}
            />
          )}
        </>
      )}
    </>
  )}
    </div>
  );
}
