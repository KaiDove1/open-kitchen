// The cafe view's brain (step 12, D-041): from a ReplayBundle, work out what every character is doing at replay
// time t. Pure functions: no React, no three.js, no fetch, so plain Node can unit-test it. The shapes and the rules
// are in web/lib/contracts/cafe.ts; the longer story is in docs/CAFE_VIEW.md section 5 and 9.8.
//
// How it works: buildCafeTimeline() replays the events ONCE and keeps one CafeFrame per prefix (after 0, 1, 2 ...
// events). cafeFrameAt() is then a binary search plus an array read. A frame only changes when an event is shown.
// Between two events the only moving things are a walk and the handoff line, and the canvas works those out every
// animation frame with walkProgress() and handoffVisible().

import {
  CAFE_DOOR,
  CAFE_LIMITS,
  CAFE_ROLES,
  CAFE_ROLE_LABELS,
  CAFE_TIMING,
  OUTSIDE_AGENTS,
  OUTSIDE_AGENT_BUILDING,
  toolBuilding,
} from "../contracts/cafe.ts";
import type {
  CafeBubble,
  CafeBuildingId,
  CafeCharacterFrame,
  CafeFrame,
  CafeHandoffLine,
  CafeLeg,
  CafePinFrame,
  CafePlace,
  CafeRole,
  CafeTimeline,
  CafeWalk,
} from "../contracts/cafe.ts";
import { FINISHED_STATUSES } from "../contracts/ops.ts";
import type { HandoffAgent, ReplayBundle, ReplayEvent, ReplayTimeline } from "../contracts/replay.ts";
import type { CharacterState } from "./characterState.ts";
import { DESKS, FLOOR, MANAGER, WP_DOOR } from "./layout.ts";
import { legLength } from "./tripRoute.ts";
import { pathLength } from "./walk.ts";
import { placePin } from "../replay/cities.ts";
import { pinsAt } from "../replay/pins.ts";
import { visibleCount } from "../replay/timeline.ts";

// ---- Which character does an event belong to? -------------------------------------------------------------------

const SCOUT_ROLES: readonly CafeRole[] = ["scout_1", "scout_2", "scout_3"];

// The role each non-scout agent name stands for. "owner" and unknown names are not here: no character.
const ROLE_OF_AGENT: Readonly<Record<string, CafeRole>> = {
  manager: "manager",
  menu: "menu",
  analyst: "analyst",
  pricer: "pricer",
  forecaster: "forecaster",
  drafter: "drafter",
  checker: "checker",
};

// The events.agent a character stands for ("scout" for all three scouts).
const AGENT_OF_ROLE: Readonly<Record<CafeRole, HandoffAgent>> = {
  manager: "manager",
  scout_1: "scout",
  scout_2: "scout",
  scout_3: "scout",
  menu: "menu",
  analyst: "analyst",
  pricer: "pricer",
  forecaster: "forecaster",
  drafter: "drafter",
  checker: "checker",
};

const INDEX_OF_ROLE: Readonly<Record<CafeRole, number>> = Object.fromEntries(
  CAFE_ROLES.map((r, i) => [r, i]),
) as Record<CafeRole, number>;

// Scouts are numbered 1..3 by the order their taskId first appears (id order). A 4th or later task is scout 3.
export function scoutSeats(events: readonly Pick<ReplayEvent, "agent" | "taskId">[]): Map<string, CafeRole> {
  const seats = new Map<string, CafeRole>();
  for (const e of events) {
    if (e.agent !== "scout" || e.taskId === null || seats.has(e.taskId)) continue;
    seats.set(e.taskId, SCOUT_ROLES[Math.min(seats.size, SCOUT_ROLES.length - 1)]);
  }
  return seats;
}

// The character an event belongs to, or null (owner, unknown agent). A scout event with no taskId is scout_1.
export function eventRole(
  e: Pick<ReplayEvent, "agent" | "taskId">,
  seats: ReadonlyMap<string, CafeRole>,
): CafeRole | null {
  if (e.agent === "scout") return e.taskId === null ? "scout_1" : (seats.get(e.taskId) ?? "scout_1");
  return Object.hasOwn(ROLE_OF_AGENT, e.agent) ? ROLE_OF_AGENT[e.agent] : null;
}

const isOutsideAgent = (role: CafeRole): boolean => (OUTSIDE_AGENTS as readonly string[]).includes(AGENT_OF_ROLE[role]);

// ---- Per-frame functions the canvas calls ------------------------------------------------------------------------

// The frame to draw at replay time t: the same object for every t with the same number of shown events.
export function cafeFrameAt(cafe: Pick<CafeTimeline, "replayMs" | "frames">, t: number): CafeFrame {
  return cafe.frames[visibleCount(cafe, t)];
}

// 0 (at the seat) .. 1 (at the end of the walk). "out" rises 0 -> 1, "in" falls 1 -> 0. A walk with endMs <= startMs is a jump
// at startMs. null (never left) is 0.
export function walkProgress(walk: CafeWalk | null, t: number): number {
  if (walk === null) return 0;
  const span = walk.endMs - walk.startMs;
  const raw = span <= 0 ? (t >= walk.endMs ? 1 : 0) : Math.min(1, Math.max(0, (t - walk.startMs) / span));
  return walk.direction === "out" ? raw : 1 - raw;
}

// How open the front door is, 0 (shut) .. 1 (open), at replay time t. Measured in metres along each walker's route (see
// CAFE_DOOR in contracts/cafe.ts), so it needs no timer and is right at any speed and when scrubbing backwards.
// Per role: L = route length (seat + layout route), doorAt = distance to the door plane (the last leg runs straight
// along -x from WP_DOOR, so it is the distance to WP_DOOR plus the gap from WP_DOOR to the wall).
const DOOR_ROUTES: Readonly<Record<string, { L: number; doorAt: number }>> = Object.fromEntries(
  [
    { role: "manager", seat: MANAGER.stand, route: MANAGER.route },
    ...DESKS.map((d) => ({ role: d.role as string, seat: d.seat, route: d.route })),
  ].map(({ role, seat, route }) => {
    const path = [seat, ...route].map(([x, , z]) => ({ x, z }));
    const toDoor = pathLength(path.slice(0, -1)); // the last point is WP_OUTSIDE; the one before it is WP_DOOR
    return [role, { L: pathLength(path), doorAt: toDoor + (WP_DOOR[0] + FLOOR.width / 2) }];
  }),
);

function tripBuilding(leg: CafeLeg | null | undefined): CafeBuildingId | null {
  if (!leg) return null;
  if (leg.from === "seat" && leg.to !== "seat") return leg.to;
  if (leg.to === "seat" && leg.from !== "seat") return leg.from;
  return null;
}

export function doorOpenness(
  characters: readonly Pick<CafeCharacterFrame, "role" | "walk" | "leg">[],
  t: number,
  reducedMotion = false,
): number {
  let best = 0;
  for (const c of characters) {
    if (c.walk === null) continue;
    const p = walkProgress(c.walk, t);
    if (p <= 0 || p >= 1) continue;
    const r = DOOR_ROUTES[c.role];
    if (!r) continue;
    const building = tripBuilding(c.leg);
    const length = building ? legLength(c.role, "seat", building) : r.L;
    const d = Math.abs(p * length - r.doorAt);
    const x = Math.min(1, Math.max(0, 1 - (d - CAFE_DOOR.fullOpenMetres) / CAFE_DOOR.easeMetres));
    const v = x * x * (3 - 2 * x); // smoothstep: 1 within fullOpenMetres, 0 at fullOpenMetres + easeMetres
    if (v > best) best = v;
  }
  return reducedMotion ? (best > 0 ? 1 : 0) : best;
}

export function handoffVisible(line: Pick<CafeHandoffLine, "startMs" | "untilMs"> | null, t: number): boolean {
  return line !== null && t >= line.startMs && t <= line.untilMs;
}

// The events the agent panel lists: the character's shown events (its own and handoffs naming it), newest first,
// at most CAFE_LIMITS.panelEvents.
export function characterEvents(
  cafe: Pick<CafeTimeline, "eventRoles">,
  events: readonly ReplayEvent[],
  role: CafeRole,
  shownCount: number,
): ReplayEvent[] {
  const out: ReplayEvent[] = [];
  const last = Math.min(shownCount, events.length, cafe.eventRoles.length);
  for (let i = last - 1; i >= 0 && out.length < CAFE_LIMITS.panelEvents; i--) {
    if (cafe.eventRoles[i].includes(role)) out.push(events[i]);
  }
  return out;
}

// ---- Building the frames -----------------------------------------------------------------------------------------

function newCharacter(role: CafeRole): CafeCharacterFrame {
  return {
    role,
    label: CAFE_ROLE_LABELS[role],
    agent: AGENT_OF_ROLE[role],
    taskId: null,
    state: "idle",
    walk: null,
    errored: false,
    seen: false,
    lastEventId: null,
    lastSummary: null,
    destination: null,
    leg: null,
    trip: [],
  };
}

// Which event (index) ends the mission: the first mission_finished, else the last event of a finished, complete
// bundle, else -1 (the mission has not ended in this data).
function missionEndIndex(bundle: ReplayBundle): number {
  const events = bundle.events;
  const finished = events.findIndex((e) => e.type === "mission_finished");
  if (finished >= 0) return finished;
  if (events.length > 0 && !bundle.truncated && FINISHED_STATUSES.includes(bundle.mission.status)) return events.length - 1;
  return -1;
}

export function buildCafeTimeline(bundle: ReplayBundle, timeline: ReplayTimeline, speed: number): CafeTimeline {
  const sp = Number.isFinite(speed) && speed > 0 ? speed : 1;
  const events = bundle.events;
  const n = events.length;
  const seats = scoutSeats(events);
  const endIdx = missionEndIndex(bundle);

  const cur: CafeCharacterFrame[] = CAFE_ROLES.map(newCharacter);
  const changes: number[][] = CAFE_ROLES.map(() => []); // per character: event indexes where its state changed
  const moves: { leg: CafeLeg; walk: CafeWalk | null; idx: number; at: number }[] = [];
  const place: CafePlace[] = CAFE_ROLES.map(() => "seat");
  const visited: CafeBuildingId[][] = CAFE_ROLES.map(() => []);

  // Pins: placed once; their states are recomputed only at the event counts where one can change.
  const placed = bundle.pins.map(placePin);
  const eventIndex = new Map<string, number>();
  timeline.eventIds.forEach((id, i) => eventIndex.set(id, i));
  const pinChangeAt = new Set<number>([0, n]);
  for (const p of bundle.pins) {
    for (const id of [p.atEventId, p.mergedAwayAtEventId]) {
      const at = id === null ? undefined : eventIndex.get(id);
      if (at !== undefined) pinChangeAt.add(at + 1);
    }
  }
  // pinsAt() wants replay times. We stand in the event index as the time: event i is "at" time i, so asking for
  // t = k - 1 shows events 0..k-1, which is exactly k events (the same prefix the frame after k events shows).
  const counter = Array.from({ length: n }, (_, i) => i);
  const pinFramesAt = (k: number): CafePinFrame[] => {
    const states = pinsAt(bundle.pins, { eventIds: timeline.eventIds, replayMs: counter }, k - 1);
    return placed.map((p, i) => ({ ...p, state: states[i].state }));
  };

  let pins = pinFramesAt(0);
  let bubble: CafeBubble | null = null;
  let handoff: CafeHandoffLine | null = null;
  const frames: CafeFrame[] = [
    { shownCount: 0, characters: cur.slice(), pins, bubble, handoff, missionEnded: false },
  ];
  const eventRoles: CafeRole[][] = [];

  for (let i = 0; i < n; i++) {
    const e = events[i];
    const t0 = timeline.replayMs[i] ?? 0;
    const own = eventRole(e, seats);
    const cameBack = new Set<number>(); // characters that returned (back_with_results) in this event

    const patch = (idx: number, p: Partial<CafeCharacterFrame>) => {
      cur[idx] = { ...cur[idx], ...p };
    };
    // A plain state change. Someone away stays away: only their own task_finished or the mission end brings them back.
    const setPlain = (idx: number, state: CharacterState) => {
      if (cur[idx].state === "away" || cur[idx].state === state) return;
      patch(idx, { state });
      changes[idx].push(i);
    };
    const startLeg = (idx: number, to: CafePlace) => {
      const from = place[idx];
      const leg: CafeLeg = { from, to, startMs: t0, endMs: t0 };
      const touchesSeat = from === "seat" || to === "seat";
      const walk: CafeWalk | null = touchesSeat
        ? { direction: to === "seat" ? "in" : "out", startMs: t0, endMs: t0 }
        : null;
      moves.push({ leg, walk, idx, at: i });
      place[idx] = to;
      changes[idx].push(i);
      return { leg, walk };
    };
    const goTo = (idx: number, building: CafeBuildingId, fresh: boolean) => {
      if (fresh) visited[idx] = [];
      visited[idx] = [...visited[idx], building];
      const { leg, walk } = startLeg(idx, building);
      patch(idx, {
        state: "away",
        walk: walk ?? cur[idx].walk,
        leg,
        destination: building,
        trip: visited[idx],
      });
    };
    const startOut = (idx: number) => {
      if (cur[idx].state === "away") return patch(idx, { errored: false });
      goTo(idx, OUTSIDE_AGENT_BUILDING[cur[idx].agent as "scout" | "menu"], true);
      patch(idx, { errored: false });
    };
    const visit = (idx: number, building: CafeBuildingId) => {
      if (cur[idx].state !== "away") return goTo(idx, building, true);
      if (visited[idx].includes(building)) return;
      goTo(idx, building, false);
    };
    const returnIn = (idx: number) => {
      const here = place[idx] === "seat" ? "web" : place[idx];
      place[idx] = here;
      const { leg, walk } = startLeg(idx, "seat");
      patch(idx, { state: "back_with_results", walk: walk ?? cur[idx].walk, leg, destination: null });
      cameBack.add(idx);
    };

    // Who a handoff end names. "scout" = every scout seen so far (scout_1 when none).
    const handoffRoles = (agent: HandoffAgent | null): CafeRole[] => {
      if (agent === null) return [];
      if (agent !== "scout") return [agent];
      const seen = SCOUT_ROLES.filter((r) => cur[INDEX_OF_ROLE[r]].seen);
      return seen.length > 0 ? seen : ["scout_1"];
    };
    const isHandoff = e.type === "handoff";
    const fromRoles = isHandoff ? handoffRoles(e.handoffFrom ?? null) : [];
    const toRoles = isHandoff ? handoffRoles(e.handoffTo ?? null) : [];

    const roles: CafeRole[] = [];
    for (const r of [own, ...fromRoles, ...toRoles]) if (r !== null && !roles.includes(r)) roles.push(r);
    eventRoles.push(roles);

    // Bookkeeping: its newest event, task and summary.
    for (const r of roles) {
      const idx = INDEX_OF_ROLE[r];
      const isScout = AGENT_OF_ROLE[r] === "scout";
      patch(idx, {
        seen: true,
        lastEventId: e.id,
        lastSummary: e.summary,
        taskId: isScout ? (r === own && e.taskId !== null ? e.taskId : cur[idx].taskId) : e.taskId,
      });
    }

    const manager = INDEX_OF_ROLE.manager;
    switch (e.type) {
      case "mission_started":
      case "approval_requested":
        setPlain(manager, "working");
        break;
      case "approval_decided":
        setPlain(manager, "idle");
        break;
      case "task_started":
        if (own !== null) {
          const idx = INDEX_OF_ROLE[own];
          if (isOutsideAgent(own)) startOut(idx);
          else {
            patch(idx, { errored: false });
            setPlain(idx, "working");
          }
        }
        break;
      case "task_finished":
        if (own !== null) {
          const idx = INDEX_OF_ROLE[own];
          if (cur[idx].state === "away") returnIn(idx);
          else setPlain(idx, "idle");
        }
        break;
      case "error":
        if (own !== null) {
          const idx = INDEX_OF_ROLE[own];
          patch(idx, { errored: true });
          setPlain(idx, "idle"); // does nothing while away: it stays away, red
        }
        break;
      case "handoff":
        // A sender that just came back keeps its walk-in and its pinned results: the scout -> manager handoff is logged
        // right after task_finished and must not cut the walk short.
        for (const r of fromRoles) {
          if (cur[INDEX_OF_ROLE[r]].state !== "back_with_results") setPlain(INDEX_OF_ROLE[r], "idle");
        }
        for (const r of toRoles) setPlain(INDEX_OF_ROLE[r], "working");
        break;
      case "tool_call": {
        const building = own === null ? null : toolBuilding(e.tool);
        if (own !== null && building !== null) visit(INDEX_OF_ROLE[own], building);
        break;
      }
      case "tool_result":
        if (own === "manager" && e.tool === "telegram" && cur[INDEX_OF_ROLE.manager].state === "away") returnIn(manager);
        break;
      default:
        break;
    }

    if (i === endIdx) {
      cur.forEach((c, idx) => {
        if (c.state === "away") returnIn(idx);
        else if (!cameBack.has(idx)) setPlain(idx, "idle");
      });
    }

    if (own !== null) {
      bubble = { role: own, eventId: e.id, text: e.summary, error: e.type === "error" };
    }
    if (isHandoff && (fromRoles.length > 0 || toRoles.length > 0)) {
      handoff = {
        eventId: e.id,
        from: e.handoffFrom ?? null,
        to: e.handoffTo ?? null,
        fromRoles,
        toRoles,
        startMs: t0,
        untilMs: t0 + CAFE_TIMING.handoffRealMs * sp,
        summary: e.summary,
      };
    }
    if (pinChangeAt.has(i + 1)) pins = pinFramesAt(i + 1);

    frames.push({
      shownCount: i + 1,
      characters: cur.slice(),
      pins,
      bubble,
      handoff,
      missionEnded: endIdx >= 0 && i >= endIdx,
    });
  }

  // Give every walk its end: min(walkRealMs x speed, replay ms until that character's next OWN state change,
  // durationMs - start). A handoff naming the character as sender is not a change while it is back_with_results (see
  // the handoff case above), so it does not cut the walk. The mission-end return can still be instant: t never passes
  // durationMs, so there is no time left to walk in.
  for (const { leg, walk, idx, at } of moves) {
    const next = changes[idx].find((j) => j > at);
    const limit = next === undefined ? timeline.durationMs : (timeline.replayMs[next] ?? timeline.durationMs);
    leg.endMs = leg.startMs + Math.min(CAFE_TIMING.walkRealMs * sp, Math.max(0, limit - leg.startMs));
    if (walk) walk.endMs = leg.endMs;
  }

  // The first moment with the most characters not idle (the draw-call test measures here).
  let busiestMs = 0;
  let most = 0;
  frames.forEach((f, k) => {
    const busy = f.characters.filter((c) => c.state !== "idle").length;
    if (k > 0 && busy > most) {
      most = busy;
      busiestMs = timeline.replayMs[k - 1] ?? 0;
    }
  });

  return { speed: sp, durationMs: timeline.durationMs, replayMs: timeline.replayMs, frames, eventRoles, busiestMs };
}
