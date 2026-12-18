// Pure row mapping and request checks for the ops API. No pg, no server-only: node --test imports this file.
import { createHash } from "node:crypto";
import type {
  AgentTaskView,
  ApprovalDecisionRequest,
  ApprovalStatus,
  ApprovalView,
  CheckProblemKind,
  CheckProblemView,
  CheckVerdict,
  CheckView,
  BaselineView,
  DraftNumberView,
  DraftView,
  ForecastDrinkRow,
  ForecastView,
  LaterAgent,
  MenuDrink,
  MenuItemView,
  PricedItemView,
  PricePlanView,
  EventScoreView,
  Finding,
  DuplicateView,
  FindingSource,
  MergeView,
  Mission,
  MissionStatus,
  MissionStartedFrom,
  NewMissionRequest,
  OpsErrorResponse,
  OpsEvent,
  OpsEventType,
  ScoutRegion,
  ScoutView,
  TaskStatus,
} from "../../contracts/ops.ts";
import type { ReplayEvent, ReplayMission, ReplayPin } from "../../contracts/replay.ts";
import { toHandoffAgent, toReplayTool } from "../../contracts/replay.ts";
import {
  APPROVAL_LIMITS,
  BASELINE_LABELS,
  LATER_AGENTS,
  MISSION_STARTED_FROM,
  OPS_AGENTS,
  OPS_LIMITS,
  PRICED_DRINKS,
  SCOUT_REGIONS,
  draftNumberSource,
} from "../../contracts/ops.ts";

type Row = Record<string, unknown>;

function iso(v: unknown): string {
  return v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString();
}
function isoOrNull(v: unknown): string | null {
  return v === null || v === undefined ? null : iso(v);
}
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}
function obj(v: unknown): Row {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
}

// Only http: and https: links are clickable. Everything else (javascript:, data:, junk) -> null.
export function safeHref(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

export function toMission(r: Row): Mission {
  return {
    id: String(r.id),
    title: String(r.title),
    prompt: String(r.prompt),
    status: r.status as MissionStatus,
    isDemo: r.is_demo === true,
    createdAt: iso(r.created_at),
    startedAt: isoOrNull(r.started_at),
    finishedAt: isoOrNull(r.finished_at),
    costUsd: num(r.cost_usd),
    leadCount: num(r.lead_count),
  };
}

export function toOpsEvent(r: Row): OpsEvent {
  return {
    id: String(r.id),
    agent: String(r.agent),
    type: r.type as OpsEventType,
    summary: String(r.summary),
    costUsd: num(r.cost_usd),
    createdAt: iso(r.created_at),
    taskId: r.task_id === null || r.task_id === undefined ? null : String(r.task_id),
  };
}

function toSources(v: unknown): FindingSource[] {
  if (!Array.isArray(v)) return [];
  const out: FindingSource[] = [];
  for (const item of v) {
    const o = obj(item);
    const url = str(o.url);
    if (url === null) continue;
    out.push({ url, quote: str(o.quote) ?? "", href: safeHref(url) });
  }
  return out;
}

export function toFinding(r: Row): Finding {
  const d = obj(r.data);
  const applicationUrl = str(d.application_url);
  return {
    id: String(r.id),
    kind: String(r.kind),
    title: String(r.title),
    score: numOrNull(r.score),
    city: str(d.city),
    startDate: str(d.start_date),
    eventType: str(d.event_type),
    applicationUrl,
    applicationHref: safeHref(applicationUrl),
    quotesCheckedOnPage: typeof d.quotes_checked_on_page === "boolean" ? d.quotes_checked_on_page : null,
    sources: toSources(r.sources),
  };
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function toEventScore(r: Row): EventScoreView {
  const d = obj(r.data);
  const band = d.predicted_profit_band;
  return {
    id: String(r.id),
    leadId: str(d.lead_id),
    title: String(r.title ?? ""),
    score: numOrNull(r.score) ?? (typeof d.score === "number" && Number.isFinite(d.score) ? d.score : null),
    band: band === "low" || band === "mid" || band === "high" ? band : null,
    reasons: strList(d.reasons),
    risks: strList(d.risks),
  };
}

export function toScoutView(r: Row): ScoutView {
  const input = obj(r.input);
  const region: ScoutRegion | null =
    typeof input.region === "string" && Object.hasOwn(SCOUT_REGIONS, input.region) ? (input.region as ScoutRegion) : null;
  return {
    taskId: String(r.id),
    region,
    regionLabel: region ? SCOUT_REGIONS[region] : "All regions",
    focus: str(input.focus),
    status: r.status as TaskStatus,
    startedAt: safeIso(r.started_at),
    finishedAt: safeIso(r.finished_at),
    leadsFound: num(r.leads_found),
  };
}

function safeIso(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// payload is the manager's merge event payload (jsonb). Only counts, ids and rule text come out of it.
// titlesById maps event_lead finding id -> title. leadCount is the fallback for `found`.
export function toMergeView(payload: unknown, titlesById: Map<string, string>, leadCount: number): MergeView {
  const p = obj(payload);
  const found = typeof p.found === "number" && Number.isInteger(p.found) && p.found >= 0 ? p.found : leadCount;
  const kept = Array.isArray(p.kept) ? p.kept.filter((x) => typeof x === "string").length : 0;
  const duplicates: DuplicateView[] = [];
  if (Array.isArray(p.duplicates)) {
    for (const item of p.duplicates) {
      const o = obj(item);
      if (typeof o.id !== "string") continue;
      duplicates.push({
        id: o.id,
        title: titlesById.get(o.id) ?? "",
        duplicateOf: str(o.duplicate_of) ?? "",
        rule: str(o.rule) ?? "",
      });
    }
  }
  return { found, kept, duplicates };
}

// ---- Step 11: replay (no payloads except handoff from/to, D-041: see lib/contracts/replay.ts) ----

export function toReplayEvent(r: Row): ReplayEvent {
  return {
    id: String(r.id),
    agent: String(r.agent),
    type: r.type as OpsEventType,
    summary: String(r.summary),
    createdAt: iso(r.created_at),
    taskId: r.task_id === null || r.task_id === undefined ? null : String(r.task_id),
    // D-041: only HANDOFF_AGENTS names pass; null for non-handoff events (SQL sends NULL) and anything unknown.
    handoffFrom: toHandoffAgent(r.handoff_from),
    handoffTo: toHandoffAgent(r.handoff_to),
    tool: toReplayTool(r.tool),
  };
}

export function toReplayMission(m: Mission): ReplayMission {
  return {
    id: m.id,
    title: m.title,
    status: m.status,
    isDemo: m.isDemo,
    createdAt: m.createdAt,
    startedAt: m.startedAt,
    finishedAt: m.finishedAt,
    costUsd: m.costUsd,
  };
}

function scoutRegionOf(v: unknown): ScoutRegion | null {
  return typeof v === "string" && Object.hasOwn(SCOUT_REGIONS, v) ? (v as ScoutRegion) : null;
}

// bigserial ids as strings: compare as numbers of digits, then lexically (no precision loss).
function idAfter(a: string, b: string): boolean {
  return a.length !== b.length ? a.length > b.length : a > b;
}

// rows: one per event_lead finding, ordered created_at, id, with columns id, title, city (trimmed, or null), data_region,
// task_region, at_event_id (the first event of the mission with created_at >= the finding's, or null).
// events: the bundle's events (id ascending). merge: the newest merge event's id and the duplicate ids it names.
export function toReplayPins(
  rows: Row[],
  events: readonly Pick<ReplayEvent, "id">[],
  merge: { eventId: string; duplicateIds: readonly string[] } | null,
): ReplayPin[] {
  const last = events.length > 0 ? events[events.length - 1].id : null;
  const inBundle = (id: string | null): string | null => (id !== null && last !== null && !idAfter(id, last) ? id : null);
  const mergeAt = merge ? inBundle(merge.eventId) : null;
  const dupes = new Set(merge ? merge.duplicateIds : []);
  return rows.map((r) => {
    const findingId = String(r.id);
    const city = typeof r.city === "string" && r.city.trim() !== "" ? r.city.trim() : null;
    const at = r.at_event_id === null || r.at_event_id === undefined ? null : String(r.at_event_id);
    return {
      findingId,
      title: String(r.title ?? ""),
      city,
      region: scoutRegionOf(r.data_region) ?? scoutRegionOf(r.task_region),
      atEventId: last === null ? null : (inBundle(at) ?? last),
      mergedAwayAtEventId: mergeAt !== null && dupes.has(findingId) ? mergeAt : null,
    };
  });
}

// ---- Step 7: menu agent and pricer ----

function finiteOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function toAgentTask(r: Row): AgentTaskView {
  const agent: LaterAgent =
    typeof r.agent === "string" && (LATER_AGENTS as readonly string[]).includes(r.agent) ? (r.agent as LaterAgent) : "menu";
  return {
    taskId: String(r.id),
    agent,
    label: OPS_AGENTS[agent],
    status: r.status as TaskStatus,
    startedAt: safeIso(r.started_at),
    finishedAt: safeIso(r.finished_at),
  };
}

// Every string in items[].citations.menu_item_ids of the price plan's data (jsonb, so defensive).
export function citedMenuItemIds(planData: unknown): Set<string> {
  const out = new Set<string>();
  const items = obj(planData).items;
  if (!Array.isArray(items)) return out;
  for (const item of items) {
    const ids = obj(obj(item).citations).menu_item_ids;
    if (!Array.isArray(ids)) continue;
    for (const id of ids) if (typeof id === "string") out.add(id);
  }
  return out;
}

export function toMenuItem(r: Row, citedIds: Set<string>): MenuItemView {
  const d = obj(r.data);
  const id = String(r.id);
  const title = String(r.title ?? "");
  const sep = title.indexOf(": ");
  const drink = d.drink;
  const sources = toSources(r.sources);
  return {
    id,
    cafeName: str(d.cafe_name) ?? (sep >= 0 ? title.slice(0, sep) : ""),
    city: str(d.city) ?? "",
    drink:
      typeof drink === "string" && (drink === "other" || (PRICED_DRINKS as readonly string[]).includes(drink))
        ? (drink as MenuDrink)
        : "other",
    menuName: str(d.menu_name) ?? "",
    sizeOz: finiteOrNull(d.size_oz),
    sizeLabel: str(d.size_label),
    priceUsd: finiteOrNull(d.price_usd),
    quotesCheckedOnPage: typeof d.quotes_checked_on_page === "boolean" ? d.quotes_checked_on_page : null,
    source: sources[0] ?? null,
    citedByPlan: citedIds.has(id),
  };
}

function count(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
}

export function toPricePlan(r: Row, menuById: Map<string, MenuItemView>): PricePlanView {
  const d = obj(r.data);
  const items: PricedItemView[] = [];
  if (Array.isArray(d.items)) {
    for (const raw of d.items) {
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) continue;
      const it = raw as Row;
      const cit = obj(it.citations);
      const menuItems: MenuItemView[] = [];
      let missing = 0;
      if (Array.isArray(cit.menu_item_ids)) {
        for (const mid of cit.menu_item_ids) {
          if (typeof mid !== "string") continue;
          const found = menuById.get(mid);
          if (found) menuItems.push(found);
          else missing += 1;
        }
      }
      const basis = it.basis;
      items.push({
        drink: str(it.drink) ?? "",
        size: str(it.size) ?? "",
        currentPrice: finiteOrNull(it.current_price),
        proposedPrice: finiteOrNull(it.proposed_price),
        change: finiteOrNull(it.change),
        basis: basis === "past events" || basis === "competitor range" || basis === "both" ? basis : null,
        competitorLow: finiteOrNull(it.competitor_low),
        competitorHigh: finiteOrNull(it.competitor_high),
        competitorItemCount: count(it.competitor_items),
        competitorCafeCount: count(it.competitor_cafes),
        aboveCostFloor: typeof it.above_cost_floor === "boolean" ? it.above_cost_floor : null,
        flags: strList(it.flags),
        reason: str(it.reason) ?? "",
        citations: { pastEventIds: strList(cit.past_event_ids), menuItems, missingMenuItems: missing },
      });
    }
  }
  const title = String(r.title ?? "");
  const prefix = "Price plan for ";
  return {
    id: String(r.id),
    leadId: str(d.lead_id),
    leadName: str(d.lead_name) ?? (title.startsWith(prefix) ? title.slice(prefix.length) : title),
    city: str(d.city) ?? "",
    items,
    skipped: strList(d.skipped),
  };
}

// ---- Step 8: forecaster and drafter ----

function stripPrefix(title: string, prefix: string): string {
  return title.startsWith(prefix) ? title.slice(prefix.length) : title;
}

// cups_by_drink -> Map of drink -> cups; only finite numbers >= 0 (others are dropped, i.e. null in the table).
function cupsMap(v: unknown): Map<string, number> {
  const out = new Map<string, number>();
  for (const [k, n] of Object.entries(obj(v))) {
    if (typeof n === "number" && Number.isFinite(n) && n >= 0) out.set(k, n);
  }
  return out;
}

function toBaseline(d: Row): { view: BaselineView; cups: Map<string, number>; keys: string[] } | null {
  const same = d.baseline_same_event_last_time;
  const near = d.baseline_nearest_past_event;
  const isObj = (v: unknown) => v !== null && typeof v === "object" && !Array.isArray(v);
  const kind = isObj(same) ? "same event last time" : isObj(near) ? "nearest past event" : null;
  if (kind === null) return null;
  const b = obj(kind === "same event last time" ? same : near);
  const cups = cupsMap(b.cups_by_drink);
  let total = 0;
  for (const n of cups.values()) total += n;
  return {
    view: {
      kind,
      label: BASELINE_LABELS[kind],
      eventId: str(b.event_id) ?? "",
      eventName: str(b.event_name) ?? "",
      date: str(b.date) ?? "",
      totalCups: total,
    },
    cups,
    keys: Object.keys(obj(b.cups_by_drink)),
  };
}

function drinkOrder(a: string, b: string): number {
  const order = PRICED_DRINKS as readonly string[];
  const ia = order.indexOf(a);
  const ib = order.indexOf(b);
  if (ia >= 0 && ib >= 0) return ia - ib;
  if (ia >= 0) return -1;
  if (ib >= 0) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function toForecast(r: Row): ForecastView {
  const d = obj(r.data);
  const base = toBaseline(d);
  const cups = cupsMap(d.cups_by_drink);
  const names = new Set<string>([...Object.keys(obj(d.cups_by_drink)), ...(base ? base.keys : [])]);
  const drinks: ForecastDrinkRow[] = [...names].sort(drinkOrder).map((drink) => ({
    drink,
    cups: cups.get(drink) ?? null,
    baselineCups: base ? (base.cups.get(drink) ?? null) : null,
  }));
  return {
    id: String(r.id),
    leadId: str(d.lead_id),
    leadName: str(d.lead_name) ?? stripPrefix(String(r.title ?? ""), "Forecast for "),
    basedOn: strList(d.based_on),
    drinks,
    totalCups: finiteOrNull(d.total_cups),
    peakHourCups: finiteOrNull(d.peak_hour_cups),
    staffNeeded: finiteOrNull(d.staff_needed),
    prepList: strList(d.prep_list),
    baseline: base ? base.view : null,
    notes: strList(d.notes),
    assumptions: strList(d.assumptions),
  };
}

export function toDraft(r: Row): DraftView {
  const d = obj(r.data);
  const inputs = obj(d.inputs);
  const numbersUsed: DraftNumberView[] = Object.entries(obj(d.numbers_used))
    .filter((e): e is [string, string] => typeof e[1] === "string")
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([field, value]) => ({ field, value, from: draftNumberSource(field) }));
  return {
    id: String(r.id),
    leadId: str(d.lead_id),
    leadName: stripPrefix(String(r.title ?? ""), "Application for ").replace(/ \(attempt \d+\)$/, ""),
    kind: str(d.kind) ?? "application",
    text: str(d.text) ?? "",
    numbersUsed,
    inputs: {
      leadId: str(inputs.lead_id),
      pricePlanId: str(inputs.price_plan_id),
      forecastId: str(inputs.forecast_id),
      profileVersion: str(inputs.profile_version),
    },
    paragraphFrom: d.paragraph_from === "model" || d.paragraph_from === "template" ? d.paragraph_from : null,
    missing: strList(d.missing),
    attempt: attemptOf(d.attempt),
  };
}

function attemptOf(v: unknown): number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 ? v : 1;
}

// ---- Step 9: checker and approvals ----

const CHECK_VERDICTS: readonly string[] = ["passed", "retry", "needs_human"];
const CHECK_KINDS: readonly string[] = ["number", "source", "private", "structure", "paragraph", "claim", "review_unavailable"];

function numbersFrom(v: unknown): DraftNumberView[] {
  return Object.entries(obj(v))
    .filter((e): e is [string, string] => typeof e[1] === "string")
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([field, value]) => ({ field, value, from: draftNumberSource(field) }));
}

export function toCheck(r: Row): CheckView {
  const d = obj(r.data);
  const verdict: CheckVerdict = CHECK_VERDICTS.includes(d.verdict as string) ? (d.verdict as CheckVerdict) : "needs_human";
  const problems: CheckProblemView[] = [];
  if (Array.isArray(d.problems)) {
    for (const raw of d.problems) {
      const o = obj(raw);
      if (typeof o.text !== "string") continue;
      const kind = typeof o.kind === "string" && CHECK_KINDS.includes(o.kind) ? (o.kind as CheckProblemKind) : "other";
      problems.push({ kind, text: o.text });
    }
  }
  return {
    id: String(r.id),
    draftId: str(d.draft_id),
    attempt: attemptOf(d.attempt),
    verdict,
    passed: verdict === "passed" && d.passed === true,
    problems,
    checked: numbersFrom(d.checked),
  };
}

// Same string as Python hashlib.sha256(text.encode()).hexdigest().
export function textSha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

// row: an approvals row. draftText: the text of the draft finding payload.draft_id (same mission), or null.
// The payload is read for three strings and never sent.
// check: the check_result finding named by payload.check_id (same mission), or null.
export function toApproval(r: Row, draftText: string | null, check: { kind: unknown; data: unknown } | null): ApprovalView {
  const p = obj(r.payload);
  const textSha = str(p.text_sha256);
  const cd = check ? obj(check.data) : {};
  const checkPassed =
    check !== null &&
    check.kind === "check_result" &&
    cd.verdict === "passed" &&
    cd.passed === true &&
    typeof cd.draft_id === "string" &&
    p.draft_id !== undefined &&
    p.draft_id !== null &&
    cd.draft_id === String(p.draft_id);
  const status = r.status === "approved" || r.status === "rejected" ? (r.status as ApprovalStatus) : "pending";
  return {
    id: String(r.id),
    kind: String(r.kind),
    summary: String(r.summary ?? ""),
    status,
    createdAt: iso(r.created_at),
    decidedAt: isoOrNull(r.decided_at),
    decidedBy: str(r.decided_by),
    note: str(r.note),
    draftId: str(p.draft_id),
    checkId: str(p.check_id),
    textSha256: textSha,
    textMatches: draftText !== null && textSha !== null && textSha256(draftText) === textSha,
    checkPassed,
  };
}

export function checkApprovalDecision(body: unknown): ApprovalDecisionRequest | OpsErrorResponse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return bad("invalid", "The request body must be a JSON object.");
  }
  const b = body as Row;
  if (Object.keys(b).some((k) => k !== "decision" && k !== "note")) return bad("invalid", "Unknown fields in the request.");
  if (b.decision !== "approve" && b.decision !== "reject") return bad("invalid", "decision must be approve or reject.");
  if (b.note === undefined || b.note === null) return { decision: b.decision };
  if (typeof b.note !== "string") return bad("invalid", "note must be text.");
  const note = b.note.trim();
  if (note.length > APPROVAL_LIMITS.noteMaxChars) {
    return bad("invalid", `The note must be at most ${APPROVAL_LIMITS.noteMaxChars} characters.`);
  }
  return note === "" ? { decision: b.decision } : { decision: b.decision, note };
}

function bad(error: OpsErrorResponse["error"], message: string): OpsErrorResponse {
  return { error, message };
}

export function isErrorResponse<T extends object>(v: T | OpsErrorResponse): v is OpsErrorResponse {
  return "error" in v;
}

export function checkNewMission(body: unknown): NewMissionRequest | OpsErrorResponse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return bad("invalid", "The request body must be a JSON object.");
  }
  const b = body as Row;
  const extra = Object.keys(b).filter((k) => k !== "request" && k !== "isDemo" && k !== "confirmSpend" && k !== "startedFrom");
  if (extra.length > 0) return bad("invalid", "Unknown fields in the request.");
  if (b.startedFrom !== undefined && !(MISSION_STARTED_FROM as readonly unknown[]).includes(b.startedFrom)) {
    return bad("invalid", `startedFrom must be one of: ${MISSION_STARTED_FROM.join(", ")}.`);
  }
  if (typeof b.request !== "string") return bad("invalid", "request must be text.");
  if (typeof b.isDemo !== "boolean" || typeof b.confirmSpend !== "boolean") {
    return bad("invalid", "isDemo and confirmSpend must be true or false.");
  }
  const request = b.request.trim();
  if (request.length < OPS_LIMITS.requestMinChars || request.length > OPS_LIMITS.requestMaxChars) {
    return bad("invalid", `The request must be ${OPS_LIMITS.requestMinChars} to ${OPS_LIMITS.requestMaxChars} characters.`);
  }
  if (!b.isDemo && !b.confirmSpend) {
    return bad("confirm_needed", `Tick "${OPS_LIMITS.confirmSpendLabel}" to start a real run.`);
  }
  const checked: NewMissionRequest = { request, isDemo: b.isDemo, confirmSpend: b.confirmSpend };
  if (b.startedFrom !== undefined) checked.startedFrom = b.startedFrom as MissionStartedFrom;
  return checked;
}
