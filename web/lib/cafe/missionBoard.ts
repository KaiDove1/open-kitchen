import { MISSION_STEP_IDS, missionBoardLabel } from "../contracts/cafe.ts";
import type { MissionBoardState, MissionStepId, MissionStepState } from "../contracts/cafe.ts";
import { FINISHED_STATUSES } from "../contracts/ops.ts";
import type { MissionStatus } from "../contracts/ops.ts";
import type { ReplayBundle, ReplayEvent, ReplayTimeline } from "../contracts/replay.ts";
import { visibleCount } from "../replay/timeline.ts";

export type BoardBundle = {
  mission: Pick<ReplayBundle["mission"], "title" | "isDemo" | "status">;
  events: readonly Pick<ReplayEvent, "agent" | "type" | "handoffFrom" | "handoffTo">[];
  truncated: boolean;
};

export const MISSION_STEP_COLOURS: Record<MissionStepState, string> = {
  todo: "#3d4348",
  active: "#f97316",
  waiting: "#ffe066",
  done: "#7fe3a0",
  stopped: "#dc2626",
};

export const MISSION_STATUS_LIGHTS: Record<MissionStatus, string> = {
  queued: MISSION_STEP_COLOURS.todo,
  running: MISSION_STEP_COLOURS.active,
  waiting_approval: MISSION_STEP_COLOURS.waiting,
  done: MISSION_STEP_COLOURS.done,
  failed: MISSION_STEP_COLOURS.stopped,
  cancelled: MISSION_STEP_COLOURS.stopped,
};

const STEP_STARTED_BY: Readonly<Record<string, MissionStepId>> = {
  scout: "scout",
  analyst: "score",
  menu: "price",
  pricer: "price",
  forecaster: "forecast",
  drafter: "draft",
  checker: "check",
};

const STEP_FINISHED_BY: Readonly<Record<string, MissionStepId>> = {
  analyst: "score",
  pricer: "price",
  forecaster: "forecast",
  drafter: "draft",
};

const STEP_STOPPED_BY: Readonly<Record<string, MissionStepId>> = { ...STEP_FINISHED_BY, checker: "check" };

function stepFor(table: Readonly<Record<string, MissionStepId>>, agent: string): MissionStepId | null {
  return Object.hasOwn(table, agent) ? table[agent] : null;
}

export function missionEndIndex(bundle: BoardBundle): number {
  const finished = bundle.events.findIndex((e) => e.type === "mission_finished");
  if (finished >= 0) return finished;
  const complete = !bundle.truncated && FINISHED_STATUSES.includes(bundle.mission.status);
  return complete ? bundle.events.length - 1 : -1;
}

export function emptyMissionBoard(mission: BoardBundle["mission"]): MissionBoardState {
  const steps = Object.fromEntries(MISSION_STEP_IDS.map((id) => [id, "todo"])) as Record<MissionStepId, MissionStepState>;
  return { label: missionBoardLabel(mission), status: "queued", steps };
}

function withStep(board: MissionBoardState, id: MissionStepId | null, state: MissionStepState): MissionBoardState {
  if (id === null || board.steps[id] === state) return board;
  return { ...board, steps: { ...board.steps, [id]: state } };
}

function withStatus(board: MissionBoardState, status: MissionStatus): MissionBoardState {
  return board.status === status ? board : { ...board, status };
}

function applyEvent(board: MissionBoardState, e: BoardBundle["events"][number], finalStatus: MissionStatus): MissionBoardState {
  const running = board.status === "queued" ? withStatus(board, "running") : board;
  switch (e.type) {
    case "task_started": {
      const started = withStep(running, stepFor(STEP_STARTED_BY, e.agent), "active");
      return e.agent === "drafter" ? withStep(started, "check", "todo") : started;
    }
    case "task_finished": {
      const id = stepFor(STEP_FINISHED_BY, e.agent);
      return id !== null && running.steps[id] === "active" ? withStep(running, id, "done") : running;
    }
    case "handoff":
      return e.handoffFrom === "scout" && e.handoffTo === "manager" ? withStep(running, "scout", "done") : running;
    case "error":
      return withStep(running, stepFor(STEP_STOPPED_BY, e.agent), "stopped");
    case "approval_requested":
      return withStatus(withStep(withStep(running, "check", "done"), "approve", "waiting"), "waiting_approval");
    case "approval_decided":
      return withStatus(withStep(running, "approve", finalStatus === "done" ? "done" : "stopped"), finalStatus);
    default:
      return running;
  }
}

function endMission(board: MissionBoardState, finalStatus: MissionStatus): MissionBoardState {
  const foundNothing = finalStatus === "failed" && board.steps.score === "todo";
  const stopped = MISSION_STEP_IDS.reduce(
    (b, id) => (b.steps[id] === "active" ? withStep(b, id, "stopped") : b),
    foundNothing ? withStep(board, "scout", "stopped") : board,
  );
  return stopped.status === "running" ? withStatus(stopped, finalStatus) : stopped;
}

export function buildMissionBoards(bundle: BoardBundle): MissionBoardState[] {
  const { status } = bundle.mission;
  const finalStatus = FINISHED_STATUSES.includes(status) ? status : "done";
  const end = missionEndIndex(bundle);
  const boards = [emptyMissionBoard(bundle.mission)];
  bundle.events.forEach((e, i) => {
    const next = applyEvent(boards[i], e, finalStatus);
    boards.push(i === end ? endMission(next, finalStatus) : next);
  });
  return boards;
}

export function missionBoardAt(
  boards: readonly MissionBoardState[],
  timeline: Pick<ReplayTimeline, "replayMs">,
  t: number,
): MissionBoardState {
  return boards[visibleCount(timeline, t)];
}
