// The replay clock (step 11, D-040). Pure functions: no React, no fetching, no pg. Relative .ts imports so plain
// Node can run the unit tests. Read by web-ui (replay page) and cafe-3d (step 12); the static demo goes through it too.
import type { ReplayEvent, ReplayTimeline } from "../contracts/replay.ts";
import { REPLAY_LIMITS } from "../contracts/replay.ts";

// events: id ascending (as the bundle sends them). Timestamps can go backwards between rows written by different
// connections, so mission time is the RUNNING MAXIMUM of createdAt. An unparseable createdAt counts as the previous
// event's time (gap 0). Gaps longer than REPLAY_LIMITS.gapCapMs are shortened to it.
type TimelineEvent = Pick<ReplayEvent, "id" | "createdAt"> & Partial<Pick<ReplayEvent, "type" | "tool">>;

const isTelegram = (e: TimelineEvent | undefined, type: "tool_call" | "tool_result"): boolean => e?.type === type && e.tool === "telegram";

function phoneHoldAfter(e: TimelineEvent | undefined): number {
  if (isTelegram(e, "tool_call")) return REPLAY_LIMITS.phoneWalkMs + REPLAY_LIMITS.phonePauseMs;
  if (isTelegram(e, "tool_result")) return REPLAY_LIMITS.phoneWalkMs;
  return 0;
}

export function buildTimeline(events: readonly TimelineEvent[]): ReplayTimeline {
  const times = events.map((e) => Date.parse(e.createdAt));
  const base = times.find((t) => Number.isFinite(t));
  const eventIds: string[] = [];
  const replayMs: number[] = [];
  const missionMs: number[] = [];
  let runningMax: number | null = null;
  let prevMission = 0;
  let prevReplay = 0;
  for (let i = 0; i < events.length; i++) {
    const t = times[i];
    if (Number.isFinite(t)) runningMax = runningMax === null ? t : Math.max(runningMax, t);
    const mission = runningMax === null || base === undefined ? 0 : runningMax - base;
    const gap = Math.max(0, mission - prevMission);
    const replay = i === 0 ? 0 : prevReplay + Math.max(Math.min(gap, REPLAY_LIMITS.gapCapMs), phoneHoldAfter(events[i - 1]));
    eventIds.push(events[i].id);
    missionMs.push(mission);
    replayMs.push(replay);
    prevMission = mission;
    prevReplay = replay;
  }
  const lastReplay = replayMs.length > 1 ? replayMs[replayMs.length - 1] : 0;
  const durationMs = lastReplay + phoneHoldAfter(events[events.length - 1]);
  const realDurationMs = missionMs.length > 1 ? missionMs[missionMs.length - 1] : 0;
  return { eventIds, replayMs, missionMs, durationMs, realDurationMs, skippedMs: Math.max(0, realDurationMs - durationMs) };
}

// How many events are shown at replay time t (ms): those with replayMs <= t, in order. Binary search.
// Seeking backwards is the same call with a smaller t.
export function visibleCount(timeline: Pick<ReplayTimeline, "replayMs">, t: number): number {
  const a = timeline.replayMs;
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// The next replay time after elapsedMs of wall-clock time at `speed`x, kept inside 0..durationMs.
export function advance(t: number, elapsedMs: number, speed: number, durationMs: number): number {
  const end = Number.isFinite(durationMs) ? Math.max(durationMs, 0) : 0;
  const next = t + elapsedMs * speed;
  if (!Number.isFinite(next)) return Number.isFinite(t) ? Math.min(Math.max(t, 0), end) : 0;
  return Math.min(Math.max(next, 0), end);
}

// "6 s", "4 min 10 s", "4 min", "1 h 2 min". Whole seconds, rounded down; never negative.
export function formatDuration(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}
