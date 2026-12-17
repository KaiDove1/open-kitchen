// Shapes for the ops view (/ops and /ops/[id], dev only: they show real missions, so never public).
// Mirrors db/schema.sql (missions, tasks, events, findings) as the API returns it, in camelCase.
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
  // Merged lead count (step 6): event_lead findings whose id is NOT listed in payload.duplicates[].id of the
  // mission's merge event(s) (see MergeView). Before the merge, and for older missions, that is every event_lead.
  // Same rule as MissionDetailResponse.findings, so the list and the detail page agree.
  leadCount: number;
};

// tasks.status, exactly the CHECK list in db/schema.sql. Every value is also a MissionStatus, so the
// existing StatusBadge and theme.missionStatusColor can show it.
export type TaskStatus = "queued" | "running" | "done" | "failed" | "cancelled";

// One events row, WITHOUT payload and without model/tokens: payload can hold fetched web text.
// Produced by: web-data. Read by: web-ui (the live feed). The worker writes the rows through cafe_agents.db.log_event.
export type OpsEvent = {
  id: string; // bigserial as a string; also the feed cursor (?after=<id>)
  agent: string; // "manager", "scout", ...
  type: OpsEventType;
  summary: string; // one plain sentence; may quote web text
  costUsd: number;
  createdAt: string; // ISO 8601
  // events.task_id (uuid), or null for mission-level events. Step 6: lets the feed say which scout a line
  // came from by matching ScoutView.taskId.
  taskId: string | null;
};

// The regions the manager hands to scouts: keys and labels mirror REGIONS in agents/cafe_agents/manager.py.
// If a region is added there, add it here too.
export const SCOUT_REGIONS = {
  cville: "Charlottesville",
  richmond: "Richmond",
  dc_nova: "DC and Northern Virginia",
} as const;
export type ScoutRegion = keyof typeof SCOUT_REGIONS;

// One scout of a mission: a tasks row with agent = 'scout' (kind 'scout_region'), step 6.
// tasks.input is {region, focus, request} from the manager. Mapping rules (map defensively, input is jsonb):
// - region: input.region when it is a key of SCOUT_REGIONS, else null (step 3-5 scouts have no region).
// - regionLabel: SCOUT_REGIONS[region], or "All regions" when region is null.
// - focus: input.focus when it is a string, else null (set only when several scouts share one region).
// - leadsFound: COUNT(findings) WHERE task_id = this task AND kind = 'event_lead', duplicates INCLUDED
//   (what this scout found, before the merge).
// input.request is not sent: the page does not need it.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (the "who is working" strip on /ops/[id]).
export type ScoutView = {
  taskId: string; // tasks.id (uuid); matches OpsEvent.taskId
  region: ScoutRegion | null;
  regionLabel: string;
  focus: string | null; // e.g. "farmers markets and recurring markets"
  status: TaskStatus;
  startedAt: string | null; // ISO 8601; several scouts running with overlapping times = working at once
  finishedAt: string | null;
  leadsFound: number;
};

// One lead the manager merged into another (one entry of the merge event's payload.duplicates).
// The duplicate finding is still in `findings` the table, never deleted; the page only stops listing it.
// Produced by: web-data. Read by: web-ui (the "N duplicates merged" note and, if shown, its list).
export type DuplicateView = {
  id: string; // uuid of the duplicate event_lead finding (payload.duplicates[].id)
  title: string; // that finding's findings.title (NOT payload name); web text, render as text only
  duplicateOf: string; // uuid of the kept lead it matched (payload.duplicates[].duplicate_of); a Finding.id
  rule: string; // payload.duplicates[].rule, e.g. "same name, date and region"; written by manager.py
};

// The manager's merge (step 6): the ONE events row with type = 'handoff', agent = 'manager',
// payload.from = 'scout' and payload.to = 'manager'. Payload: {from, to, found: int, kept: [finding ids],
// duplicates: [{id, name, duplicate_of, rule}]}. The server reads this one payload to build the view and sends
// only the fields below; it never sends the payload itself. If there were ever two, the newest (highest id) wins.
// Produced by: web-data. Read by: web-ui (leads table note).
export type MergeView = {
  found: number; // payload.found when a non-negative integer, else the number of event_lead findings
  kept: number; // payload.kept length (non-string entries ignored)
  duplicates: DuplicateView[]; // entries whose id is a string; title "" if the finding is missing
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
// all leads, all scores, the scouts and the merge. The detail page polls this every OPS_LIMITS.pollMs until the
// mission is finished.
// Produced by: web-data (web/app/api/ops/missions/[id]/route.ts). Read by: web-ui (/ops/[id]).
export type MissionDetailResponse = {
  mission: Mission;
  events: OpsEvent[]; // replay order (id ascending)
  // kind "event_lead" only, oldest first, WITHOUT the leads listed as duplicates in the merge (same rule as
  // Mission.leadCount). Before the merge exists every lead is listed, so the table fills live while scouts work.
  findings: Finding[];
  scores: EventScoreView[]; // kind "event_score" only, oldest first; if two share a leadId, the last one wins
  scouts: ScoutView[]; // step 6: tasks with agent 'scout', oldest first (created_at, id); [] for none
  merge: MergeView | null; // step 6: null until the manager has merged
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
// busy (409): a mission is queued or running. no_budget (409): real run with remainingUsd below missionLimitUsd.
// forbidden (403): wrong Origin or Host. not_found (404): production, or no such mission.
export type OpsErrorCode = "invalid" | "confirm_needed" | "busy" | "no_budget" | "forbidden" | "not_found";
export type OpsErrorResponse = { error: OpsErrorCode; message: string };

// Missions in these states never change again: stop polling.
export const FINISHED_STATUSES: readonly MissionStatus[] = ["done", "failed", "cancelled"];

// One mission's shared spend cap (step 6, D-035): 3 scouts at $0.25 each plus the analyst, all from one budget.
// Mirrors MISSION_LIMIT_USD in agents/cafe_agents/llm.py (MissionBudget.from_env).
const MISSION_LIMIT_USD = 1.0;

// Numbers and texts shared by the server guards and the page. The spend values mirror the Python defaults
// (agents/cafe_agents/llm.py MISSION_LIMIT_USD and SPEND_LIMIT_USD, run_scout.py SPEND_SINCE, worker.py
// MAX_AGE_MIN): if Kai changes them in agents/.env, change them here too. The Python guard is the one that
// really stops spending.
export const OPS_LIMITS = {
  requestMinChars: 3,
  requestMaxChars: 120,
  titlePrefix: "Scout: ",
  pollMs: 2000,
  stalledAfterMs: 3 * 60 * 1000, // running with no new event for this long: show "stalled"
  queuedExpiresMinutes: 10, // the worker cancels queued missions older than this
  missionLimitUsd: MISSION_LIMIT_USD, // the POST refuses a real run when less than this is left overall
  spendLimitUsd: 10,
  spendSince: "2026-12-17",
  listLimit: 50,
  confirmSpendLabel: `This spends up to $${MISSION_LIMIT_USD.toFixed(2)}`, // "This spends up to $1.00"
  workerCommand: "python -m cafe_agents.worker",
} as const;
