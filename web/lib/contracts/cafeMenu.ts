import type { CafeRole } from "./cafe.ts";
import type { MissionListResponse, NewMissionRequest, NewMissionResponse, OpsErrorResponse, ScoutRegion } from "./ops.ts";
import { OPS_LIMITS, SCOUT_REGIONS, scoutRegionsNamed } from "./ops.ts";

export const CAFE_CHARACTER_ACTIONS = ["details", "send_off", "configure"] as const;
export type CafeCharacterActionId = (typeof CAFE_CHARACTER_ACTIONS)[number];

export type CafeCharacterAction = {
  id: CafeCharacterActionId;
  label: string;
  disabledReason: string | null;
};

export const CAFE_SCOUT_ROLES = ["scout_1", "scout_2", "scout_3"] as const;
export type CafeScoutRole = (typeof CAFE_SCOUT_ROLES)[number];

export const CAFE_SCOUT_DEFAULT_REGION: Record<CafeScoutRole, ScoutRegion> = {
  scout_1: "cville",
  scout_2: "richmond",
  scout_3: "dc_nova",
};

export function isCafeScoutRole(role: CafeRole): role is CafeScoutRole {
  return (CAFE_SCOUT_ROLES as readonly string[]).includes(role);
}

export const CAFE_ACTION_TEXT = {
  details: "Details",
  configure: "Configure",
  sendFull: "Start a full mission",
  sendRegion: (region: ScoutRegion) => `Start a mission focused on ${SCOUT_REGIONS[region]}`,
  sendOther: "Start a mission",
  demoReadOnly: "Demo: read only",
  needsEarlierAgents: "Needs results from earlier agents; start a mission from the manager",
} as const;

export function cafeSendLabel(role: CafeRole): string {
  if (role === "manager") return CAFE_ACTION_TEXT.sendFull;
  if (isCafeScoutRole(role)) return CAFE_ACTION_TEXT.sendRegion(CAFE_SCOUT_DEFAULT_REGION[role]);
  return CAFE_ACTION_TEXT.sendOther;
}

export function cafeCharacterActions(role: CafeRole, canSend: boolean): CafeCharacterAction[] {
  const sendReason = !canSend
    ? CAFE_ACTION_TEXT.demoReadOnly
    : role === "manager" || isCafeScoutRole(role)
      ? null
      : CAFE_ACTION_TEXT.needsEarlierAgents;
  return [
    { id: "details", label: CAFE_ACTION_TEXT.details, disabledReason: null },
    { id: "send_off", label: cafeSendLabel(role), disabledReason: sendReason },
    { id: "configure", label: CAFE_ACTION_TEXT.configure, disabledReason: null },
  ];
}

export const CAFE_MENU_OPENERS = ["canvas-click", "canvas-right-click", "staff-list"] as const;
export type CafeMenuOpener = (typeof CAFE_MENU_OPENERS)[number];

export type CafeCharacterMenuRequest = {
  role: CafeRole;
  clientX: number;
  clientY: number;
  opener: CafeMenuOpener;
};

export type CafeCharacterMenuProps = {
  request: CafeCharacterMenuRequest;
  label: string;
  actions: readonly CafeCharacterAction[];
  onAction: (role: CafeRole, action: CafeCharacterActionId) => void;
  onClose: () => void;
};

export const CAFE_MENU_KEYS = {
  next: "ArrowDown",
  previous: "ArrowUp",
  first: "Home",
  last: "End",
  close: "Escape",
  activate: ["Enter", " "],
  openFromRow: ["ContextMenu", "Shift+F10"],
} as const;

export const CAFE_MENU_TEXT = {
  staffActions: "Actions",
} as const;

export function cafeMenuLabel(characterLabel: string): string {
  return `Actions for ${characterLabel}`;
}

export const CAFE_MENU_TEST_IDS = {
  menu: "cafe-character-menu",
  hoverLabel: "cafe-hover-label",
} as const;

export function cafeMenuItemTestId(action: CafeCharacterActionId): string {
  return `cafe-menu-${action}`;
}

export function cafeStaffActionsTestId(role: CafeRole): string {
  return `cafe-actions-${role}`;
}

export type CafeSendDraft =
  | { kind: "full"; request: string }
  | { kind: "region"; region: ScoutRegion; focus: string };

export function cafeDefaultSendDraft(role: CafeRole): CafeSendDraft | null {
  if (role === "manager") return { kind: "full", request: "" };
  if (isCafeScoutRole(role)) return { kind: "region", region: CAFE_SCOUT_DEFAULT_REGION[role], focus: "" };
  return null;
}

export function cafeFocusMaxChars(region: ScoutRegion): number {
  return OPS_LIMITS.requestMaxChars - SCOUT_REGIONS[region].length - 2;
}

export function cafeSendRequestText(draft: CafeSendDraft): string {
  if (draft.kind === "full") return draft.request.trim();
  const focus = draft.focus.trim();
  return focus ? `${SCOUT_REGIONS[draft.region]}, ${focus}` : SCOUT_REGIONS[draft.region];
}

export type CafeSendChoice = { isDemo: boolean; confirmSpend: boolean };

export const CAFE_SEND_DEFAULT_CHOICE: CafeSendChoice = { isDemo: true, confirmSpend: false };

export type CafeSendStatus = { busy: boolean; remainingUsd: number };

export const CAFE_SEND_PROBLEMS = [
  "loading",
  "too_short",
  "too_long",
  "other_region",
  "busy",
  "no_budget",
  "confirm_needed",
] as const;
export type CafeSendProblem = (typeof CAFE_SEND_PROBLEMS)[number];

export const CAFE_SEND_PROBLEM_TEXT: Record<CafeSendProblem, string> = {
  loading: "Checking whether a mission is already running.",
  too_short: `Write at least ${OPS_LIMITS.requestMinChars} characters.`,
  too_long: `Keep it to ${OPS_LIMITS.requestMaxChars} characters.`,
  other_region: "The focus names another region, so the manager would not send 3 scouts to this one. Remove it.",
  busy: "A mission is already queued or running. Wait for it to finish.",
  no_budget: `Less than $${OPS_LIMITS.missionLimitUsd.toFixed(2)} of the budget is left. Use a demo run.`,
  confirm_needed: `Tick "${OPS_LIMITS.confirmSpendLabel}" to start a real run.`,
};

export function cafeSendProblems(
  draft: CafeSendDraft,
  choice: CafeSendChoice,
  status: CafeSendStatus | null,
): CafeSendProblem[] {
  const text = cafeSendRequestText(draft);
  const out: CafeSendProblem[] = [];
  if (status === null) out.push("loading");
  if (text.length < OPS_LIMITS.requestMinChars) out.push("too_short");
  if (text.length > OPS_LIMITS.requestMaxChars) out.push("too_long");
  if (draft.kind === "region") {
    const named = scoutRegionsNamed(text);
    if (named.length !== 1 || named[0] !== draft.region) out.push("other_region");
  }
  if (status?.busy) out.push("busy");
  if (!choice.isDemo && status !== null && status.remainingUsd < OPS_LIMITS.missionLimitUsd) out.push("no_budget");
  if (!choice.isDemo && !choice.confirmSpend) out.push("confirm_needed");
  return out;
}

export function cafeSendBody(draft: CafeSendDraft, choice: CafeSendChoice): NewMissionRequest {
  return {
    request: cafeSendRequestText(draft),
    isDemo: choice.isDemo,
    confirmSpend: choice.isDemo ? false : choice.confirmSpend,
    startedFrom: "cafe",
  };
}

export function cafeBudgetText(remainingUsd: number): string {
  return `$${Math.max(0, remainingUsd).toFixed(2)} left of $${OPS_LIMITS.spendLimitUsd.toFixed(2)}`;
}

export const CAFE_SEND_TEXT = {
  titleFull: "Start a full mission",
  titleRegion: "Start a mission focused on one region",
  requestLabel: "What should the mission look for?",
  regionLabel: "Region",
  focusLabel: "Focus (optional)",
  regionNote: (region: ScoutRegion) =>
    `This runs 3 scouts in ${SCOUT_REGIONS[region]}, then the whole mission (analyst, menu agent, pricer, forecaster, drafter, checker).`,
  fullNote: "The manager splits it between scouts, then the whole mission runs.",
  requestPreview: "Request sent:",
  demoRun: "Demo run ($0)",
  spends: OPS_LIMITS.confirmSpendLabel,
  approvalNote: "The draft still waits for your approval; nothing is sent.",
  send: "Start mission",
  cancel: "Cancel",
  sending: "Starting...",
  workerReminder: `Queued. The worker must be running: ${OPS_LIMITS.workerCommand} (add --fake for a $0 demo run).`,
} as const;

export type CafeSendActions = {
  loadStatus: () => Promise<MissionListResponse | OpsErrorResponse>;
  start: (body: NewMissionRequest) => Promise<NewMissionResponse | OpsErrorResponse>;
  openMission: (missionId: string) => void;
};

export type CafeSendDialogProps = {
  role: CafeRole;
  label: string;
  initial: CafeSendDraft;
  actions: CafeSendActions;
  onClose: () => void;
};

export const CAFE_SEND_TEST_IDS = {
  dialog: "cafe-send-dialog",
  request: "cafe-send-request",
  region: "cafe-send-region",
  focus: "cafe-send-focus",
  preview: "cafe-send-preview",
  demoRun: "cafe-send-demo",
  confirmSpend: "cafe-send-confirm",
  budget: "cafe-send-budget",
  problems: "cafe-send-problems",
  send: "cafe-send-submit",
  cancel: "cafe-send-cancel",
} as const;
