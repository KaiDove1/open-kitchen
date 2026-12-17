// Shapes for the ops view (/ops and /ops/[id], dev only: they show real missions, so never public).
// Mirrors db/schema.sql (missions, events, findings) as the API returns it, in camelCase.
// Node-safe: types plus one `as const` object, no enums, so plain Node can import it in unit tests.
//
// Database facts the server mapping must handle (pg returns these as strings or Dates):
// - events.id is bigserial: pg returns it as a string, and it stays a string here.
// - cost_usd is numeric(10,5) and findings.score is numeric: pg returns strings; the mapping turns them into numbers.
// - timestamptz comes back as a Date: the mapping turns it into an ISO 8601 string.
// - Everything in findings.data and findings.sources, and every event summary, can contain text from the web.
//   It is untrusted: render it as text only, never as HTML, and link only through the `...Href` fields below.

// missions.status, exactly the CHECK list in db/schema.sql.
export type MissionStatus = "queued" | "running" | "waiting_approval" | "done" | "failed" | "cancelled";

// events.type, exactly the CHECK list in db/schema.sql.
export type OpsEventType =
  | "mission_started"
  | "task_started"
  | "thought"
  | "tool_call"
  | "tool_result"
  | "handoff"
  | "finding"
  | "approval_requested"
  | "approval_decided"
  | "task_finished"
  | "mission_finished"
  | "error";

// One missions row plus two totals.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (mission list and detail header).
export type Mission = {
  id: string; // uuid
  title: string; // "Scout: <request>" for missions started from the page
  prompt: string; // the request text the worker gives the scout
  status: MissionStatus;
  isDemo: boolean; // true = run on the fake model, $0, made-up leads
  createdAt: string; // ISO 8601
  startedAt: string | null;
  finishedAt: string | null;
  costUsd: number; // SUM(events.cost_usd) for this mission
  leadCount: number; // COUNT(findings) WHERE kind = 'event_lead'
};

// One events row, WITHOUT payload and without model/tokens/task_id: payload can hold fetched web text.
// Produced by: web-data. Read by: web-ui (the live feed). The worker writes the rows through cafe_agents.db.log_event.
export type OpsEvent = {
  id: string; // bigserial as a string; also the feed cursor (?after=<id>)
  agent: string; // "manager", "scout", ...
  type: OpsEventType;
  summary: string; // one plain sentence; may quote web text
  costUsd: number;
  createdAt: string; // ISO 8601
};

// One entry of findings.sources ([{url, quote}], written by the scout).
// href is url only when it parses as an http: or https: URL; otherwise null and the page shows url as plain text.
export type FindingSource = {
  url: string;
  quote: string;
  href: string | null;
};

// One findings row. The data fields are the ones the scout writes for kind "event_lead" (run_scout.save_lead:
// the EventLead fields minus sources, plus quotes_checked_on_page). Any field can be missing in old or other rows,
// so each one is null when absent or of the wrong type.
// Produced by: web-data. Read by: web-ui (the findings table).
export type Finding = {
  id: string; // uuid
  kind: string; // always "event_lead" in MissionDetailResponse.findings (scores travel in EventScoreView)
  title: string; // the event name
  score: number | null; // the scout's confidence, 0 to 1
  city: string | null; // data.city
  startDate: string | null; // data.start_date, "YYYY-MM-DD"
  eventType: string | null; // data.event_type
  applicationUrl: string | null; // data.application_url, as text
  applicationHref: string | null; // applicationUrl only when http(s), else null
  quotesCheckedOnPage: boolean | null; // data.quotes_checked_on_page
  sources: FindingSource[];
};

// The analyst's profit guess for a lead (EventScore.predicted_profit_band in agents/cafe_agents/analyst.py).
export type ProfitBand = "low" | "mid" | "high";

// One findings row of kind "event_score": the analyst's score for one lead (step 5). Written by
// run_scout.AnalystDbRecorder.save_score: title = the lead name, findings.score = 0..100, sources = [],
// data = {lead_id, score, predicted_profit_band, similar_past_events, reasons, risks}.
// Not the same scale as Finding.score: that one is the scout's 0..1 confidence; this one is the analyst's 0..100.
// Mapping rules (any field can be missing or of the wrong type, so map defensively):
// - leadId: data.lead_id when it is a string, else null (an unmatched score is still listed, not dropped).
// - score: the findings.score column as a number; if null, data.score when it is a number; else null.
// - band: data.predicted_profit_band when it is exactly "low", "mid" or "high", else null.
// - reasons, risks: the string entries of data.reasons / data.risks; anything else (or a non-array) gives [].
// title, reasons and risks hold web text (lead name) and model text: untrusted, render as text only.
// similar_past_events is not sent: the page does not need it.
// Produced by: web-data (lib/server/ops/rows.ts toEventScore). Read by: web-ui (the findings table).
export type EventScoreView = {
  id: string; // uuid of the event_score finding
  leadId: string | null; // uuid of the event_lead finding it scores (Finding.id)
  title: string; // the lead name, as the analyst saw it
  score: number | null; // 0 to 100
  band: ProfitBand | null;
  reasons: string[];
  risks: string[];
};

// Overall model spend since the guard's start date (the same sum the Python spend guard uses).
// remainingUsd = limitUsd - SUM(events.cost_usd) WHERE model IS NOT NULL AND created_at >= since. Can go below 0.
export type SpendBudget = {
  limitUsd: number;
  spentUsd: number;
  remainingUsd: number;
  since: string; // "YYYY-MM-DD"
};

// GET /api/ops/missions -> newest first, at most 50.
// Produced by: web-data (web/app/api/ops/missions/route.ts). Read by: web-ui (/ops).
export type MissionListResponse = {
  missions: Mission[];
  budget: SpendBudget;
  busy: boolean; // a mission is running, or queued within the last OPS_LIMITS.queuedExpiresMinutes: the form is disabled
};

// GET /api/ops/missions/[id]?after=<event id> -> the mission, events with id > after (all when after is absent),
// all leads and all scores. The detail page polls this every OPS_LIMITS.pollMs until the mission is finished.
// Produced by: web-data (web/app/api/ops/missions/[id]/route.ts). Read by: web-ui (/ops/[id]).
export type MissionDetailResponse = {
  mission: Mission;
  events: OpsEvent[]; // replay order (id ascending)
  findings: Finding[]; // kind "event_lead" only, oldest first (so the leads table and leadCount agree)
  // kind "event_score" only, oldest first; if two share a leadId, the last one wins.
  // Optional only until web-data's route sends it (step 5); web-architect then makes it required. Read it as `scores ?? []`.
  scores?: EventScoreView[];
  serverTime: string; // ISO; compare with the last event's createdAt for "stalled", so the PC clock does not matter
};

// POST /api/ops/missions body (JSON, Content-Type application/json).
// Produced by: web-ui (the new mission form). Read by: web-data.
export type NewMissionRequest = {
  request: string; // trimmed length OPS_LIMITS.requestMinChars..requestMaxChars
  isDemo: boolean; // the "demo run ($0)" checkbox, checked by default
  confirmSpend: boolean; // must be true when isDemo is false (the OPS_LIMITS.confirmSpendLabel checkbox)
};

// POST /api/ops/missions answer: 201 with the queued mission.
export type NewMissionResponse = { mission: Mission };

// Any 4xx answer from the ops API. message is plain text for the page to show.
// invalid (400): bad JSON, request too short/long, unknown fields. confirm_needed (400): real run without confirmSpend.
// busy (409): a mission is queued or running. no_budget (409): real run with remainingUsd below taskLimitUsd.
// forbidden (403): wrong Origin or Host. not_found (404): production, or no such mission.
export type OpsErrorCode = "invalid" | "confirm_needed" | "busy" | "no_budget" | "forbidden" | "not_found";
export type OpsErrorResponse = { error: OpsErrorCode; message: string };

// Missions in these states never change again: stop polling.
export const FINISHED_STATUSES: readonly MissionStatus[] = ["done", "failed", "cancelled"];

// Numbers and texts shared by the server guards and the page. The spend values mirror the Python defaults
// (agents/cafe_agents/llm.py TASK_LIMIT_USD and SPEND_LIMIT_USD, run_scout.py SPEND_SINCE, worker.py MAX_AGE_MIN):
// if Kai changes them in agents/.env, change them here too. The Python guard is the one that really stops spending.
export const OPS_LIMITS = {
  requestMinChars: 3,
  requestMaxChars: 120,
  titlePrefix: "Scout: ",
  pollMs: 2000,
  stalledAfterMs: 3 * 60 * 1000, // running with no new event for this long: show "stalled"
  queuedExpiresMinutes: 10, // the worker cancels queued missions older than this
  taskLimitUsd: 0.5,
  spendLimitUsd: 10,
  spendSince: "2026-12-17",
  listLimit: 50,
  confirmSpendLabel: "This spends up to $0.50",
  workerCommand: "python -m cafe_agents.worker",
} as const;
