// Shapes for the ops view (/ops and /ops/[id], dev only: they show real missions, so never public).
// Mirrors db/schema.sql (missions, tasks, events, findings) as the API returns it, in camelCase.
// Node-safe: types, `as const` objects and one tiny function, no enums, so plain Node can import it in unit tests.
//
// Database facts the server mapping must handle (pg returns these as strings or Dates):
// - events.id is bigserial: pg returns it as a string, and it stays a string here.
// - cost_usd is numeric(10,5) and findings.score is numeric: pg returns strings; the mapping turns them into numbers.
// - timestamptz comes back as a Date: the mapping turns it into an ISO 8601 string.
// - Everything in findings.data and findings.sources, and every event summary, can contain text from the web.
//   It is untrusted: render it as text only, never as HTML, and link only through the `...Href` fields below.

// missions.status, exactly the CHECK list in db/schema.sql.
export type MissionStatus = "queued" | "running" | "waiting_approval" | "done" | "failed" | "cancelled";

// The word StatusBadge shows for each status (step 9). Colour is in theme.missionStatusColor; always show the word.
// waiting_approval: the agents are finished and a checked draft waits for the owner's Approve or Reject.
export const MISSION_STATUS_LABELS: Record<MissionStatus, string> = {
  queued: "queued",
  running: "running",
  waiting_approval: "waiting for approval",
  done: "done",
  failed: "failed",
  cancelled: "cancelled",
};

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
  agent: string; // a key of OPS_AGENTS ("manager", "scout", ... "drafter"); show with opsAgentLabel()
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

export const SCOUT_REGION_KEYWORDS: Record<ScoutRegion, readonly string[]> = {
  cville: ["charlottesville", "cville", "uva", "albemarle", "crozet"],
  richmond: ["richmond", "rva", "vcu"],
  dc_nova: ["dc", "d c", "washington", "nova", "northern virginia", "arlington", "alexandria", "fairfax"],
};

export function scoutRegionsNamed(text: string): ScoutRegion[] {
  const words = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).join(" ")} `;
  return (Object.keys(SCOUT_REGION_KEYWORDS) as ScoutRegion[]).filter((r) =>
    SCOUT_REGION_KEYWORDS[r].some((k) => words.includes(` ${k} `)),
  );
}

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

// ---- Step 7: menu agent and pricer ----------------------------------------------------------------------------

// Agents that write to `events` and `tasks`, with the label the page shows. OpsEvent.agent stays a plain string
// (an unknown agent is still shown, as its raw name); use opsAgentLabel() for the text.
// Mirrors the agent names passed to cafe_agents.db.log_event in agents/cafe_agents/ (manager.py, scout.py,
// run_scout.py recorders). If an agent is added there, add it here too.
export const OPS_AGENTS = {
  manager: "Manager",
  scout: "Scout",
  analyst: "Analyst",
  menu: "Menu agent",
  pricer: "Pricer",
  forecaster: "Forecaster", // step 8
  drafter: "Drafter", // step 8
  checker: "Checker", // step 9: agents/cafe_agents/checker.py (events, one check_draft task, check_result findings)
  owner: "Owner", // step 9: the person who decides an approval; written by the web (approval_decided events), no tasks
} as const;
export type OpsAgent = keyof typeof OPS_AGENTS;
export function opsAgentLabel(agent: string): string {
  return Object.hasOwn(OPS_AGENTS, agent) ? OPS_AGENTS[agent as OpsAgent] : agent;
}

// The business's drinks the pricer prices, in its order. Mirrors DRINKS in agents/cafe_agents/menu.py.
export const PRICED_DRINKS = ["latte", "cold brew", "matcha latte", "iced tea", "hot chocolate", "lemonade"] as const;
// A menu item's drink: one of PRICED_DRINKS, or "other" (saved but never used for pricing).
export type MenuDrink = (typeof PRICED_DRINKS)[number] | "other";

// The agents that run after the analyst, one task each, in mission order (step 7: menu, pricer; step 8:
// forecaster, drafter; step 9: checker, kind 'check_draft'). The drafter keeps one task across its retries.
export const LATER_AGENTS = ["menu", "pricer", "forecaster", "drafter", "checker"] as const;
export type LaterAgent = (typeof LATER_AGENTS)[number];

// One task of an agent in LATER_AGENTS: a tasks row with agent 'menu' (kind 'collect_menu_prices'), 'pricer'
// (kind 'price_plan'), 'forecaster' (kind 'forecast'), 'drafter' (kind 'draft_application') or 'checker'
// (kind 'check_draft'), children of the
// manager task. Created only when the mission reaches them, so a mission that stops after the analyst has none.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (the "who is working" strip, beside the scouts).
export type AgentTaskView = {
  taskId: string; // tasks.id (uuid); matches OpsEvent.taskId
  agent: LaterAgent;
  label: string; // OPS_AGENTS[agent]
  status: TaskStatus;
  startedAt: string | null; // ISO 8601
  finishedAt: string | null;
};

// One findings row of kind "menu_item" (agent 'menu'): a drink price from another cafe's own menu page.
// Written by run_scout.MenuDbRecorder.save_menu_item: title "<cafe>: <menu name>", sources [{url, quote}],
// data = {cafe_name, city, drink, menu_name, size_oz, size_label, price_usd, quotes_checked_on_page}.
// Mapping rules (map defensively, data is jsonb):
// - cafeName, menuName, city: the data string, else "" (cafeName falls back to the part of title before ": ").
// - drink: data.drink when it is one of PRICED_DRINKS or "other", else "other".
// - sizeOz, priceUsd: finite numbers, else null. sizeLabel: string, else null.
// - source: the FIRST entry of sources mapped like FindingSource (href only when http(s)), else null.
// - citedByPlan: true when this id is in any item's citations.menu_item_ids of the mission's price plan.
// Web text (cafe name, menu name, quote, url): untrusted, render as text only, link only through source.href.
// Produced by: web-data (lib/server/ops/rows.ts). Read by: web-ui (the "Menu prices collected" list and the
// competitor rows inside a price plan's citations).
export type MenuItemView = {
  id: string; // uuid of the menu_item finding; what PricePlan citations.menu_item_ids point to
  cafeName: string;
  city: string;
  drink: MenuDrink; // "other": show as "not used" (the pricer never uses it)
  menuName: string; // the drink's name as the menu writes it
  sizeOz: number | null;
  sizeLabel: string | null;
  priceUsd: number | null;
  quotesCheckedOnPage: boolean | null;
  source: FindingSource | null;
  citedByPlan: boolean;
};

// PricedItem.basis in agents/cafe_agents/pricer.py.
export type PriceBasis = "past events" | "competitor range" | "both";

// What one proposed price rests on (PricedItem.citations). Every priced item has at least one entry in
// pastEventIds or menuItems (the pricer refuses to build an item without one).
export type PriceCitationsView = {
  pastEventIds: string[]; // citations.past_event_ids: ids of the business's past events (demo ids in demo mode); text
  // citations.menu_item_ids resolved against this mission's menu_item findings, in the cited order.
  menuItems: MenuItemView[];
  missingMenuItems: number; // cited ids with no menu_item finding in this mission (should be 0; show it if not)
};

// One drink of the plan (PricedItem in agents/cafe_agents/pricer.py), snake_case -> camelCase.
// Numbers that are missing or not finite map to null; flags keep only string entries; reason "" when missing.
export type PricedItemView = {
  drink: string; // one of PRICED_DRINKS in practice; shown as text
  size: string; // always "regular" today
  currentPrice: number | null; // today's price, USD
  proposedPrice: number | null; // USD, on $0.25 steps
  change: number | null; // proposed - current; show the sign ("+$0.25", "-$0.50", "no change")
  basis: PriceBasis | null; // null when the stored value is not one of the three
  competitorLow: number | null; // 25th percentile of regular-size competitor prices; null = too few to form a range
  competitorHigh: number | null; // 75th percentile
  competitorItemCount: number; // competitor_items (a count), 0 when missing
  competitorCafeCount: number; // competitor_cafes (a count), 0 when missing
  aboveCostFloor: boolean | null; // the plan holds no cost figure, only this yes/no
  flags: string[]; // e.g. "raised to meet the target margin", "above market"
  reason: string; // one plain sentence written by code (pricer.py), not by a model
  citations: PriceCitationsView;
};

// The pricer's proposal for the top lead: the ONE findings row of kind "price_plan" (agent 'pricer') of the
// mission; if there were ever two, the newest (created_at, then id) wins. data = PricePlan in pricer.py:
// {lead_id, lead_name, city, items[], skipped[]}. A proposal only: nothing on the page changes a price.
// The plan holds the business's prices: demo numbers in demo mode; this page is dev-only and never public.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (the "Price plan for <lead>" table on /ops/[id]).
export type PricePlanView = {
  id: string; // uuid of the price_plan finding
  leadId: string | null; // data.lead_id; a Finding.id when the lead is still listed
  leadName: string; // data.lead_name, else the findings.title without "Price plan for "; web text
  city: string; // data.city, else ""
  items: PricedItemView[]; // data.items, in the stored order (non-object entries skipped)
  skipped: string[]; // drinks with no evidence at all, not priced
};

// Fixed text shown above the price plan. web-qa checks for it.
export const PRICE_PLAN_NOTE = "Proposal only. Nothing on this page changes a price.";

// ---- Step 8: forecaster and drafter ----------------------------------------------------------------------------

// HTML ids of the sections on /ops/[id], so the draft can link to the price plan and forecast it used
// (href="#forecast-section"). Fixed strings, never built from data.
export const OPS_SECTION_IDS = {
  pricePlan: "price-plan-section",
  forecast: "forecast-section",
  draft: "draft-section",
} as const;

// Baseline.kind in agents/cafe_agents/forecaster.py, with the label the page shows.
export const BASELINE_LABELS = {
  "same event last time": "Same event last time",
  "nearest past event": "Nearest past event (no same-name event found)",
} as const;
export type BaselineKind = keyof typeof BASELINE_LABELS;

// The past event shown beside the forecast (Baseline in forecaster.py). The forecast stores two fields and fills
// at most one: baseline_same_event_last_time, else baseline_nearest_past_event.
// Mapping rule: kind comes from WHICH field held an object (same_event_last_time first), not from data.kind.
export type BaselineView = {
  kind: BaselineKind;
  label: string; // BASELINE_LABELS[kind]
  eventId: string; // event_id, else ""; a past-event id of the business (demo ids in demo mode)
  eventName: string; // event_name, else ""
  date: string; // "YYYY-MM-DD" as stored, else ""
  totalCups: number; // sum of the baseline's cups_by_drink (finite, >= 0 values only)
};

// One drink row of the forecast table: the forecast and the baseline side by side.
export type ForecastDrinkRow = {
  drink: string;
  cups: number | null; // data.cups_by_drink[drink]; null when this drink is only in the baseline
  baselineCups: number | null; // baseline cups_by_drink[drink]; null when there is no baseline or no such drink
};

// The forecaster's forecast for the top lead: the ONE findings row of kind "forecast" (agent 'forecaster') of the
// mission; if there were ever two, the newest (created_at, then id) wins. data = Forecast in forecaster.py:
// {lead_id, lead_name, based_on[], cups_by_drink{drink:int}, total_cups, peak_hour_cups, staff_needed, prep_list[],
// baseline_same_event_last_time, baseline_nearest_past_event, notes[], assumptions[]}.
// PRIVATE: cups are the business's sales volume. Shown on the dev-only ops page only, never in a draft, never on a
// public page. The Draft panel links to this section; it never copies a number from it.
// Mapping rules (map defensively, data is jsonb):
// - drinks: the union of the forecast's and the baseline's cups_by_drink keys. jsonb does not keep key order, so
//   sort: PRICED_DRINKS order first, then any other drink alphabetically. Cups: finite numbers >= 0, else null.
// - totalCups, peakHourCups, staffNeeded: finite numbers, else null.
// - basedOn, prepList, notes, assumptions: the string entries only, else [].
// - leadName: data.lead_name, else findings.title without "Forecast for "; web text.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (the Forecast panel on /ops/[id]).
export type ForecastView = {
  id: string; // uuid of the forecast finding; DraftView.inputs.forecastId points here
  leadId: string | null;
  leadName: string;
  basedOn: string[]; // past event ids the forecast is the median of (0 to 3)
  drinks: ForecastDrinkRow[];
  totalCups: number | null;
  peakHourCups: number | null; // cups in the busiest hour
  staffNeeded: number | null;
  prepList: string[]; // e.g. "latte: 52 cups", written by code
  baseline: BaselineView | null; // null when no past event had sales
  notes: string[]; // written by code, e.g. "based on only 2 past event(s)"
  assumptions: string[]; // fixed demo assumptions, shown under FORECAST_ASSUMPTIONS_HEADING
};

// Fixed texts for the Forecast panel. web-qa checks for them.
export const FORECAST_NOTE = "Private: these cups are the business's sales volume. They stay on this page and never go into a draft.";
export const FORECAST_ASSUMPTIONS_HEADING = "Demo assumptions (to confirm)";

// One number in the draft and where it came from (one entry of Draft.numbers_used).
export type DraftNumberView = {
  field: string; // e.g. "price.latte", "lead.start_date"
  value: string; // the value as written in the text, e.g. "$4.50", "2027-05-01"
  from: string; // draftNumberSource(field), e.g. "price plan: proposed price for latte"
};

// Plain words for a numbers_used field. Mirrors the slots in render() in agents/cafe_agents/drafter.py.
export function draftNumberSource(field: string): string {
  if (field.startsWith("price.")) return `price plan: proposed price for ${field.slice(6)}`;
  const lead: Record<string, string> = {
    "lead.start_date": "lead: start date",
    "lead.name": "lead: event name",
    "lead.venue": "lead: venue",
    "lead.city": "lead: city",
  };
  return Object.hasOwn(lead, field) ? lead[field] : field;
}

// The drafter's application for the top lead: the newest findings row of kind "draft" (agent 'drafter') of the
// mission (created_at, then id). From step 9 a mission can have up to CHECK_MAX_ATTEMPTS drafts (one per attempt,
// title "Application for <lead> (attempt N)" from attempt 2); the newest is the one that counts.
// data = Draft in drafter.py: {lead_id, kind: "application", text, numbers_used{field: value}, inputs{lead_id,
// price_plan_id, forecast_id, profile_version}, paragraph_from: "model" | "template", missing[], attempt}.
// text holds web text (the lead name, venue) and one model-written paragraph: UNTRUSTED. Render it as React text
// inside <pre> (white-space: pre-wrap), never as HTML or Markdown, never with dangerouslySetInnerHTML.
// Nothing is sent, ever: approving only marks it approved (see APPROVAL_NOTE).
// Mapping rules (map defensively, data is jsonb):
// - text: data.text when a string, else "".
// - numbersUsed: entries whose value is a string, sorted by field (jsonb does not keep key order); from =
//   draftNumberSource(field).
// - inputs: each value a string, else null. paragraphFrom: "model" or "template", else null.
// - leadName: findings.title without "Application for " and without a trailing " (attempt N)"; web text.
// - attempt (step 9): data.attempt when an integer >= 1, else 1 (step 8 drafts have no attempt field).
// - missing: the string entries of data.missing ("prices" and/or "forecast": the draft was made without
//   them), else [] when data.missing is absent or not an array.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (the Draft panel on /ops/[id]).
export type DraftView = {
  id: string; // uuid of the draft finding
  leadId: string | null;
  leadName: string;
  kind: string; // "application" today (quote mode waits on Kai)
  text: string;
  numbersUsed: DraftNumberView[];
  inputs: {
    leadId: string | null;
    pricePlanId: string | null; // link to OPS_SECTION_IDS.pricePlan only when it equals PricePlanView.id
    forecastId: string | null; // link to OPS_SECTION_IDS.forecast only when it equals ForecastView.id
    profileVersion: string | null; // e.g. "demo-1"
  };
  paragraphFrom: "model" | "template" | null;
  missing: string[]; // inputs the draft was made without, e.g. ["prices", "forecast"]; [] when complete
  attempt: number; // step 9: 1, 2 or 3 (CHECK_MAX_ATTEMPTS); the third always uses the template paragraph
};

// Fixed texts for the Draft panel. web-qa checks for them.
export const DRAFT_NOTE = "Draft only. Nothing is sent: the checker reads it first, then it waits for the owner.";
export const DRAFT_TEMPLATE_BADGE = "template paragraph"; // shown when paragraphFrom is "template"
// When DraftView.missing is not empty: DRAFT_INCOMPLETE_PREFIX + missing.join(", no "),
// e.g. "Incomplete: no prices, no forecast".
export const DRAFT_INCOMPLETE_PREFIX = "Incomplete: no ";
// Shown on finished missions that have no forecast / no draft finding.
export const FORECAST_NOT_SAVED = "No forecast was saved for this mission.";
export const DRAFT_NOT_SAVED = "No draft was saved for this mission.";

// ---- Step 9: checker and approvals (D-038) ---------------------------------------------------------------------

// At most this many drafts per mission: the first and two retries. Mirrors MAX_DRAFTS in agents/cafe_agents/graph.py.
export const CHECK_MAX_ATTEMPTS = 3;

// CheckResult.verdict in agents/cafe_agents/checker.py.
// passed: an approval waits. retry: only the paragraph was wrong, the drafter tries again (seen only while running).
// needs_human: a number, source, private value or structure was wrong; no approval row, no override.
export type CheckVerdict = "passed" | "retry" | "needs_human";

// Problem.kind in checker.py (ProblemKind). "paragraph" and "claim" are the only kinds a retry can fix.
export type CheckProblemKind = "number" | "source" | "private" | "structure" | "paragraph" | "claim" | "review_unavailable";

// One entry of CheckResult.problems. text is a FIXED sentence written by checker.py code, never model or web text
// (the lead name is not in it), so it is safe to show; still render it as text.
export type CheckProblemView = {
  kind: CheckProblemKind | "other"; // "other" when the stored kind is not one of the known ones
  text: string;
};

// The checker's verdict on the newest draft: the newest findings row of kind "check_result" (agent 'checker') of
// the mission (created_at, then id); one row per draft attempt. data = CheckResult in checker.py:
// {draft_id, attempt, passed, verdict, problems[{kind, text}], checked{field: value}}.
// Mapping rules (map defensively, data is jsonb):
// - draftId: data.draft_id when a string, else null. The panel shows the check beside the draft only when
//   draftId === DraftView.id; otherwise it says the check is for an older draft (should not happen once finished).
// - attempt: data.attempt when an integer >= 1, else 1.
// - verdict: data.verdict when one of CheckVerdict, else "needs_human" (an unreadable check never counts as passed).
// - passed: verdict === "passed" AND data.passed === true.
// - problems: entries that are objects with a string text; kind as above. Stored order.
// - checked: entries whose value is a string, sorted by field, from = draftNumberSource(field) (same fields as
//   Draft.numbers_used: "price.<drink>", "lead.start_date"). This is what the checker recomputed itself.
// Produced by: web-data (lib/server/ops/rows.ts toCheck). Read by: web-ui (the Check panel on /ops/[id]).
export type CheckView = {
  id: string; // uuid of the check_result finding (approvals.payload.check_id points here)
  draftId: string | null;
  attempt: number; // show "attempt N of CHECK_MAX_ATTEMPTS"
  verdict: CheckVerdict;
  passed: boolean;
  problems: CheckProblemView[]; // [] when passed
  checked: DraftNumberView[];
};

// Verdict words for the Check panel. Always show the word; colour (theme.checkVerdictColor) is a hint only.
export const CHECK_VERDICT_LABELS: Record<CheckVerdict, string> = {
  passed: "Passed",
  retry: "Sent back to the drafter",
  needs_human: "Needs a person",
};

// approvals.status, exactly the CHECK list in db/schema.sql.
export type ApprovalStatus = "pending" | "approved" | "rejected";

// The newest approvals row of the mission (created_at, then id). Only kind 'send_application' exists today (no
// change_price approvals until something can change a price, D-038). payload = {draft_id, check_id, lead_id,
// price_plan_id, text_sha256}; the server reads it and sends only the fields below, never the payload itself.
// Mapping rules:
// - draftId, checkId, textSha256: the payload string, else null.
// - textMatches: computed by the server: sha256 (hex, UTF-8) of the text of the draft finding payload.draft_id
//   (same mission, kind 'draft') equals payload.text_sha256. false when the draft or hash is missing.
//   The worker hashes with Python hashlib.sha256(text.encode()).hexdigest(); Node's
//   createHash("sha256").update(text, "utf8").digest("hex") gives the same string.
// - checkPassed: computed by the server (D-038: a failed check has no override, and the web must not rely on the
//   Python worker alone for that). true only when ALL hold for the findings row whose id = payload.check_id:
//   same mission as the approval, kind 'check_result', data.verdict === "passed", data.passed === true, and
//   data.draft_id === payload.draft_id (both strings). Anything missing or of the wrong
//   type gives false. Same reading as CheckView.passed, plus the same-draft check.
// - decidedBy: approvals.decided_by ('owner' when decided from the ops page), else null.
// The rule for the buttons and the POST: textMatches false or checkPassed false refuses ONLY "approve" (409
// text_changed / check_not_passed; text_changed is tested first). "reject" stays allowed while the approval is
// pending, so a mission is never stuck in waiting_approval: rejecting sends nothing and is always safe.
// summary is written by run_scout.py but contains the lead name (web text): render as text only.
// note is the owner's own words from the reject/approve form: render as text only.
// Produced by: web-data (lib/server/ops/). Read by: web-ui (the Approval panel on /ops/[id]).
export type ApprovalView = {
  id: string; // approvals.id (uuid); POST /api/ops/approvals/<id>
  kind: string; // "send_application"
  summary: string;
  status: ApprovalStatus;
  createdAt: string; // ISO 8601
  decidedAt: string | null;
  decidedBy: string | null; // show with opsAgentLabel(): "owner" -> "Owner"
  note: string | null;
  // The draft that was checked. "Copy approved text" copies that draft's text only, and only when status is
  // "approved" AND textMatches is true (otherwise the text on the page is not the text that was approved).
  draftId: string | null;
  checkId: string | null;
  textSha256: string | null;
  textMatches: boolean; // false: show APPROVAL_TEXT_CHANGED; no Approve button (POST approve: 409); Reject stays
  checkPassed: boolean; // false: show APPROVAL_CHECK_NOT_PASSED; no Approve button (POST approve: 409); Reject stays
};

// Limits for the decision form, shared by the form and the POST check.
export const APPROVAL_LIMITS = {
  noteMaxChars: 500, // after trim; an empty note is stored as NULL
} as const;

// POST /api/ops/approvals/[id] body (JSON, Content-Type application/json). Unknown fields: 400 invalid.
// Produced by: web-ui (the Approval panel, after its confirm step). Read by: web-data (rows.ts checkApprovalDecision).
export type ApprovalDecision = "approve" | "reject";
export type ApprovalDecisionRequest = {
  decision: ApprovalDecision;
  note?: string; // optional, trimmed length 0..APPROVAL_LIMITS.noteMaxChars
};

// POST /api/ops/approvals/[id] answer: 200 with the decided approval and the mission's new status
// ("done" after approve, "cancelled" after reject). Errors: OpsErrorResponse (see OpsErrorCode).
// Produced by: web-data. Read by: web-ui.
export type ApprovalDecisionResponse = {
  approval: ApprovalView;
  missionStatus: MissionStatus;
};

// The one plain sentence web-data writes as events.summary (agent 'owner', type 'approval_decided').
// Fixed text: no note, no lead name, so the feed never shows owner or web text from this event.
export const APPROVAL_DECIDED_SUMMARIES: Record<ApprovalDecision, string> = {
  approve: "The owner approved the application. Nothing was sent; the owner pastes it into the organiser's form.",
  reject: "The owner rejected the application. The mission is cancelled.",
};

// Fixed texts for the Check and Approval panels. web-qa checks for them.
export const APPROVAL_NOTE =
  "Approving sends nothing. After you approve, copy the text and paste it into the organiser's form yourself.";
export const CHECK_NO_OVERRIDE_NOTE =
  "This draft did not pass the check, so it cannot be approved. There is no override: fix the cause and run a new mission.";
export const CHECK_RETRY_NOTE = "The paragraph goes back to the drafter for another attempt.";
export const CHECK_OLDER_DRAFT_NOTE = "This check is for an older draft attempt.";
export const CHECK_NOT_SAVED = "No check was saved for this mission.";
export const APPROVAL_TEXT_CHANGED =
  "The draft text no longer matches the text the checker passed, so it cannot be approved. You can still reject it.";
export const APPROVAL_CHECK_NOT_PASSED =
  "This approval does not point to a passed check of this draft, so it cannot be approved. You can still reject it.";

// The 409 messages of POST /api/ops/approvals/[id] (OpsErrorResponse.message). Fixed text, no ids, no web text.
export const APPROVAL_ERROR_MESSAGES = {
  text_changed: "The draft text no longer matches the text the checker passed. Only Reject is possible.",
  check_not_passed: "This approval does not point to a passed check of this draft. Only Reject is possible.",
} as const;
export const APPROVAL_CONFIRM = {
  approve: "Approve this application? Nothing is sent; you paste the text into the organiser's form yourself.",
  reject: "Reject this application? The mission is cancelled and cannot be approved later.",
} as const;
export const APPROVAL_COPY_LABEL = "Copy approved text";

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
  // Step 7. Optional only so an older server answer still parses; web-data always sends them.
  agentTasks?: AgentTaskView[]; // tasks with agent in LATER_AGENTS, oldest first (created_at, id); [] for none
  menuItems?: MenuItemView[]; // kind "menu_item" only, oldest first, including drink "other"; [] for none
  pricePlan?: PricePlanView | null; // kind "price_plan", newest; null until the pricer has saved one
  // Step 8. Optional for the same reason; web-data always sends them.
  forecast?: ForecastView | null; // kind "forecast", newest; null until the forecaster has saved one
  draft?: DraftView | null; // kind "draft", newest; null until the drafter has saved one
  // Step 9. Optional for the same reason; web-data always sends them.
  check?: CheckView | null; // kind "check_result", newest; null until the checker has saved one
  approval?: ApprovalView | null; // newest approvals row; null when none (a failed check never makes one)
  serverTime: string; // ISO; compare with the last event's createdAt for "stalled", so the PC clock does not matter
};

// POST /api/ops/missions body (JSON, Content-Type application/json).
// Produced by: web-ui (the new mission form). Read by: web-data.
export type NewMissionRequest = {
  request: string; // trimmed length OPS_LIMITS.requestMinChars..requestMaxChars
  isDemo: boolean; // the "demo run ($0)" checkbox, checked by default
  confirmSpend: boolean; // must be true when isDemo is false (the OPS_LIMITS.confirmSpendLabel checkbox)
  startedFrom?: MissionStartedFrom;
};

export const MISSION_STARTED_FROM = ["form", "cafe"] as const;
export type MissionStartedFrom = (typeof MISSION_STARTED_FROM)[number];

export const MISSION_TITLE_PREFIXES: Record<MissionStartedFrom, string> = {
  form: "Scout: ",
  cafe: "Cafe: ",
};

// POST /api/ops/missions answer: 201 with the queued mission.
export type NewMissionResponse = { mission: Mission };

// Any 4xx answer from the ops API. message is plain text for the page to show.
// invalid (400): bad JSON, request too short/long, unknown fields. confirm_needed (400): real run without confirmSpend.
// busy (409): a mission is queued or running. no_budget (409): real run with remainingUsd below missionLimitUsd.
// forbidden (403): wrong Origin or Host. not_found (404): production, or no such mission or approval (also a
// malformed uuid). Step 9, POST /api/ops/approvals/[id], both 409 and nothing changes:
// already_decided: the approval is not pending, or its mission is no longer waiting_approval (any decision).
// text_changed: decision "approve" only: the draft's text no longer hashes to approvals.payload.text_sha256.
// check_not_passed: decision "approve" only: ApprovalView.checkPassed would be false (re-checked inside the
// transaction, like text_changed). Order: not_found, already_decided, text_changed, check_not_passed.
// "reject" is never refused for text_changed or check_not_passed. Messages: APPROVAL_ERROR_MESSAGES.
export type OpsErrorCode =
  | "invalid"
  | "confirm_needed"
  | "busy"
  | "no_budget"
  | "forbidden"
  | "not_found"
  | "already_decided"
  | "text_changed"
  | "check_not_passed";
export type OpsErrorResponse = { error: OpsErrorCode; message: string };

// Missions in these states never change again: stop polling.
// waiting_approval is NOT in it: the page keeps polling, so a decision (from this tab or another) shows up.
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
