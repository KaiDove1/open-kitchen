// Test-only database helper. Inserts demo missions titled "Test: ..." and never deletes anything.
// The connection string is read from web/.env.local and is never printed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import pg from "pg";

function databaseUrl(): string {
  const text = readFileSync(join(process.cwd(), ".env.local"), "utf8");
  const line = text.split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
  if (!line) throw new Error("DATABASE_URL missing in web/.env.local");
  return line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
}

let pool: pg.Pool | null = null;
function db(): pg.Pool {
  if (!pool) pool = new pg.Pool({ connectionString: databaseUrl(), max: 2 });
  return pool;
}
export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = null;
}

export const SCRIPT_TEXT = "<script>alert(1)</script>";
export const BAD_URL = "javascript:alert(1)";
export const SEEDED_TITLE = "Test: seeded";
export const ERROR_SUMMARY = "Test error: the page timed out";

async function addEvent(mission: string, type: string, summary: string, cost: number, at: Date) {
  await db().query(
    `INSERT INTO events (mission_id, agent, type, summary, cost_usd, created_at) VALUES ($1, 'scout', $2, $3, $4, $5)`,
    [mission, type, summary, cost, at],
  );
}

export const MODEL_TEXT = "<b>Demo: model text</b>";
// Leads in the order they were found (oldest first) and the analyst score each one got.
// Expected ranking: Bad Link 90, Tie A 70, Tie B 70, Good 40, Unscored (no score) last.
export const RANKED_TITLES = ["Test Lead Bad Link", "Test Lead Tie A", "Test Lead Tie B", "Test Lead Good", "Test Lead Unscored"];
export const SEEDED_LEADS = 5;
export const SEEDED_EVENTS = 5;

async function addHandoff(mission: string, at: Date) {
  await db().query(
    `INSERT INTO events (mission_id, agent, type, summary, cost_usd, created_at) VALUES ($1, 'manager', 'handoff', $2, 0, $3)`,
    [mission, "Scout hands 5 leads to the analyst.", at],
  );
}

// Adds whatever is missing (by title), so a mission seeded by an earlier run is topped up, never duplicated.
async function ensureSeed(id: string, at: (s: number) => Date) {
  const has = async (kind: string, title: string) =>
    (await db().query(`SELECT 1 FROM findings WHERE mission_id = $1 AND kind = $2 AND title = $3`, [id, kind, title])).rowCount! > 0;
  const leadId = async (title: string): Promise<string> =>
    (await db().query(`SELECT id FROM findings WHERE mission_id = $1 AND kind = 'event_lead' AND title = $2 ORDER BY created_at LIMIT 1`, [id, title])).rows[0].id;
  const addLead = async (title: string, conf: number, sources: unknown, secs: number) => {
    if (await has("event_lead", title)) return;
    await db().query(
      `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score, created_at) VALUES ($1, 'scout', 'event_lead', $2, $3, $4, $5, $6)`,
      [id, title, JSON.stringify({ city: "Testville", start_date: "2026-03-14", event_type: "market", application_url: BAD_URL, quotes_checked_on_page: true }), JSON.stringify(sources), conf, at(secs)],
    );
  };
  await addLead("Test Lead Good", 0.9, [{ url: "https://example.com/good", quote: "a quote" }], 5);
  await addLead("Test Lead Bad Link", 0.5, [{ url: BAD_URL, quote: "bad" }], 6);
  await addLead("Test Lead Tie A", 0.6, [], 7);
  await addLead("Test Lead Tie B", 0.6, [], 8);
  await addLead("Test Lead Unscored", 0.4, [], 9);

  const addScore = async (title: string, score: number, band: string, reasons: string[], risks: string[], secs: number) => {
    if (await has("event_score", title)) return;
    const lead_id = await leadId(title);
    await db().query(
      `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score, created_at) VALUES ($1, 'analyst', 'event_score', $2, $3, '[]', $4, $5)`,
      [id, title, JSON.stringify({ lead_id, score, predicted_profit_band: band, similar_past_events: [], reasons, risks }), score, at(secs)],
    );
  };
  await addScore("Test Lead Good", 40, "low", ["Small crowd"], ["Rain"], 20); // found first, scored low: out of order
  await addScore("Test Lead Bad Link", 90, "high", [MODEL_TEXT, "Busy weekend"], ["Long drive", "Permit fee"], 21);
  await addScore("Test Lead Tie A", 70, "mid", ["Steady crowd"], [], 22);
  await addScore("Test Lead Tie B", 70, "mid", [], ["Few stalls"], 23);

  const hand = await db().query(`SELECT 1 FROM events WHERE mission_id = $1 AND type = 'handoff'`, [id]);
  if (hand.rowCount === 0) await addHandoff(id, at(4.5));
}

// One finished demo mission, reused between runs (found by title) so the table does not fill with copies.
export async function seedDone(): Promise<string> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [SEEDED_TITLE]);
  if (found.rows[0]) {
    const base = new Date(found.rows[0].created_at).getTime();
    await ensureSeed(found.rows[0].id, (s) => new Date(base + s * 1000));
    return found.rows[0].id;
  }
  const t0 = Date.now() - 3600_000;
  const at = (s: number) => new Date(t0 + s * 1000);
  const ins = await db().query(
    `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
     VALUES ($1, 'Test: seeded prompt', 'done', true, $2, $2, $3) RETURNING id`,
    [SEEDED_TITLE, at(0), at(30)],
  );
  const id: string = ins.rows[0].id;
  await addEvent(id, "mission_started", "Test mission started", 0, at(1));
  await addEvent(id, "tool_call", `Searching for ${SCRIPT_TEXT}`, 0.0123, at(2));
  await addHandoff(id, at(2.5));
  await addEvent(id, "error", ERROR_SUMMARY, 0, at(3));
  await addEvent(id, "mission_finished", "Test mission finished", 0, at(4));
  await ensureSeed(id, at);
  return id;
}

// A running demo mission whose last event is 4 minutes old. Call finishMission afterwards.
export async function seedStalled(): Promise<string> {
  const now = Date.now();
  const ins = await db().query(
    `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at)
     VALUES ('Test: stalled', 'Test: stalled prompt', 'running', true, $1, $1) RETURNING id`,
    [new Date(now - 5 * 60_000)],
  );
  const id: string = ins.rows[0].id;
  await addEvent(id, "mission_started", "Test stalled mission started", 0, new Date(now - 4 * 60_000));
  return id;
}

export async function finishMission(id: string): Promise<void> {
  await db().query(`UPDATE missions SET status = 'failed', finished_at = now() WHERE id = $1 AND status IN ('queued','running')`, [id]);
}

// Safety net: any "Test:" demo mission still queued or running is closed (UPDATE only).
export async function closeStrayTestMissions(): Promise<void> {
  await db().query(`UPDATE missions SET status = 'cancelled', finished_at = now() WHERE (title LIKE 'Test:%' OR prompt LIKE 'Test:%') AND is_demo AND status IN ('queued','running')`);
}

// ---- Step 6: a finished mission with 3 scouts running at once and one merged duplicate -----------------------
export const SCOUTS_TITLE = "Test: scouts";
export const SCOUT_REQUEST_SECRET = "Test: secret scout request text";
export const SCOUT_FOCUS = "farmers markets and recurring markets";
export const DUP_TITLE = "<b>Demo</b>";
export const DUP_KEPT_TITLE = "Test Scout Alpha";
export const DUP_RULE = "same name, date and region";
export const SCOUT_KEPT = 4; // leads in the table after the merge
export const SCOUT_FOUND = 5; // leads the scouts saved before the merge

// Idempotent: found by title; the tasks, leads and merge event are added once, never deleted.
export async function seedScouts(): Promise<string> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [SCOUTS_TITLE]);
  let id: string;
  let t0: number;
  if (found.rows[0]) {
    id = found.rows[0].id;
    t0 = new Date(found.rows[0].created_at).getTime();
  } else {
    t0 = Date.now() - 1800_000;
    const ins = await db().query(
      `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
       VALUES ($1, 'Test: scouts prompt', 'done', true, $2, $2, $3) RETURNING id`,
      [SCOUTS_TITLE, new Date(t0), new Date(t0 + 40_000)],
    );
    id = ins.rows[0].id;
  }
  const at = (s: number) => new Date(t0 + s * 1000);
  const had = await db().query(`SELECT 1 FROM tasks WHERE mission_id = $1 AND agent = 'scout'`, [id]);
  if (had.rowCount! > 0) return id;

  const addTask = async (agent: string, kind: string, input: unknown, parent: string | null, from: number, to: number): Promise<string> =>
    (await db().query(
      `INSERT INTO tasks (mission_id, parent_task_id, agent, kind, input, status, created_at, started_at, finished_at)
       VALUES ($1, $2, $3, $4, $5, 'done', $6, $6, $7) RETURNING id`,
      [id, parent, agent, kind, JSON.stringify(input), at(from), at(to)],
    )).rows[0].id;
  const manager = await addTask("manager", "plan_scouts", {}, null, 1, 2);
  // Overlapping start and finish times: the three scouts worked at the same time.
  const cville = await addTask("scout", "scout_region", { region: "cville", focus: SCOUT_FOCUS, request: SCOUT_REQUEST_SECRET }, manager, 2, 20);
  const richmond = await addTask("scout", "scout_region", { region: "richmond", focus: null, request: SCOUT_REQUEST_SECRET }, manager, 2.5, 22);
  const nova = await addTask("scout", "scout_region", { region: "dc_nova", request: SCOUT_REQUEST_SECRET }, manager, 3, 24);

  const lead = async (task: string, title: string, secs: number): Promise<string> =>
    (await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, score, created_at)
       VALUES ($1, $2, 'scout', 'event_lead', $3, $4, '[]', 0.7, $5) RETURNING id`,
      [id, task, title, JSON.stringify({ city: "Testville", start_date: "2026-04-04", event_type: "market", quotes_checked_on_page: true }), at(secs)],
    )).rows[0].id;
  const alpha = await lead(cville, DUP_KEPT_TITLE, 10);
  const delta = await lead(cville, "Test Scout Delta", 11);
  const beta = await lead(richmond, "Test Scout Beta", 12);
  const dup = await lead(nova, DUP_TITLE, 13);
  const gamma = await lead(nova, "Test Scout Gamma", 14);

  const ev = async (task: string | null, agent: string, type: string, summary: string, payload: unknown, secs: number) =>
    db().query(
      `INSERT INTO events (mission_id, task_id, agent, type, summary, payload, cost_usd, created_at) VALUES ($1, $2, $3, $4, $5, $6, 0, $7)`,
      [id, task, agent, type, summary, JSON.stringify(payload), at(secs)],
    );
  await ev(null, "manager", "mission_started", "Test scouts mission started", {}, 0.5);
  await ev(cville, "scout", "tool_call", "Test: cville scout searching", { q: "secret payload text" }, 5);
  await ev(richmond, "scout", "tool_call", "Test: richmond scout searching", {}, 6);
  await ev(nova, "scout", "tool_call", "Test: nova scout searching", {}, 7);
  await ev(null, "manager", "handoff", "Manager merged 5 leads into 4.", {
    from: "scout", to: "manager", found: SCOUT_FOUND, kept: [alpha, delta, beta, gamma],
    duplicates: [{ id: dup, name: DUP_TITLE, duplicate_of: alpha, rule: DUP_RULE }],
  }, 30);
  return id;
}

// ---- Step 7: menu agent, pricer, menu items and a price plan -----------------------------------------------
export const PRICE_TITLE = "Test: price plan";
export const PRICE_LEAD = "Test Price Fair";
export const PRICE_CAFE_SCRIPT = "<script>alert(1)</script>";
export const PRICE_MISSING_ID = "00000000-0000-4000-8000-00000000dead";
export const PRICE_MENU_ITEMS = 4;

// Idempotent: found by title; the tasks, lead, menu items and plan are added once, never deleted. All names and
// prices are made up. The plan cites 3 of the 4 menu items (the 4th is drink "other") plus one id that does not exist.
export async function seedPricePlan(): Promise<string> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [PRICE_TITLE]);
  let id: string;
  let t0: number;
  if (found.rows[0]) {
    id = found.rows[0].id;
    t0 = new Date(found.rows[0].created_at).getTime();
  } else {
    t0 = Date.now() - 1200_000;
    const ins = await db().query(
      `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
       VALUES ($1, 'Test: price plan prompt', 'done', true, $2, $2, $3) RETURNING id`,
      [PRICE_TITLE, new Date(t0), new Date(t0 + 40_000)],
    );
    id = ins.rows[0].id;
  }
  const at = (s: number) => new Date(t0 + s * 1000);
  const had = await db().query(`SELECT 1 FROM tasks WHERE mission_id = $1 AND agent = 'pricer'`, [id]);
  if (had.rowCount! > 0) return id;

  const addTask = async (agent: string, kind: string, parent: string | null, from: number, to: number): Promise<string> =>
    (await db().query(
      `INSERT INTO tasks (mission_id, parent_task_id, agent, kind, input, status, created_at, started_at, finished_at)
       VALUES ($1, $2, $3, $4, '{}', 'done', $5, $5, $6) RETURNING id`,
      [id, parent, agent, kind, at(from), at(to)],
    )).rows[0].id;
  const manager = await addTask("manager", "plan_scouts", null, 1, 2);
  const menu = await addTask("menu", "collect_menu_prices", manager, 10, 20);
  const pricer = await addTask("pricer", "price_plan", manager, 21, 30);

  const lead = (await db().query(
    `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score, created_at)
     VALUES ($1, 'scout', 'event_lead', $2, $3, '[]', 0.7, $4) RETURNING id`,
    [id, PRICE_LEAD, JSON.stringify({ city: "Testville", start_date: "2026-05-02", event_type: "market", quotes_checked_on_page: true }), at(5)],
  )).rows[0].id;

  const addMenu = async (cafe: string, drink: string, menuName: string, price: number, url: string, quote: string, secs: number): Promise<string> =>
    (await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at)
       VALUES ($1, $2, 'menu', 'menu_item', $3, $4, $5, $6) RETURNING id`,
      [id, menu, `${cafe}: ${menuName}`,
        JSON.stringify({ cafe_name: cafe, city: "Testville", drink, menu_name: menuName, size_oz: 12, size_label: "regular", price_usd: price, quotes_checked_on_page: true }),
        JSON.stringify([{ url, quote }]), at(secs)],
    )).rows[0].id;
  const a = await addMenu("Test Cafe One", "latte", "House Latte", 4.5, "https://example.com/one/menu", "House Latte 4.50", 11);
  const b = await addMenu("Test Cafe Two", "latte", "Café Latte", 5.0, "https://example.com/two/menu", "Cafe Latte 5.00", 12);
  const c = await addMenu(PRICE_CAFE_SCRIPT, "cold brew", "Cold Brew", 5.25, BAD_URL, "Cold Brew 5.25", 13);
  await addMenu("Test Cafe Four", "other", "Test Smoothie", 6.0, "https://example.com/four/menu", "Test Smoothie 6.00", 14);

  const item = (drink: string, current: number, proposed: number, over: Record<string, unknown>) => ({
    drink, size: "regular", current_price: current, proposed_price: proposed, change: Math.round((proposed - current) * 100) / 100,
    basis: "both", competitor_low: null, competitor_high: null, competitor_items: 0, competitor_cafes: 0,
    above_cost_floor: true, flags: [], reason: `Test reason for ${drink}`, citations: { past_event_ids: [], menu_item_ids: [] }, ...over,
  });
  const data = {
    lead_id: lead, lead_name: PRICE_LEAD, city: "Testville",
    items: [
      item("latte", 4.25, 4.5, { basis: "both", competitor_low: 4.5, competitor_high: 5.0, competitor_items: 2, competitor_cafes: 2, citations: { past_event_ids: ["demo-001", "demo-002"], menu_item_ids: [a, b] } }),
      item("cold brew", 5.0, 5.0, { basis: "competitor range", flags: ["thin evidence"], citations: { past_event_ids: [], menu_item_ids: [c, PRICE_MISSING_ID] } }),
      item("matcha latte", 5.5, 5.25, { basis: "past events", citations: { past_event_ids: ["demo-003"], menu_item_ids: [] } }),
      item("iced tea", 3.0, 3.0, { basis: "past events", citations: { past_event_ids: ["demo-001"], menu_item_ids: [] } }),
    ],
    skipped: ["hot chocolate"],
  };
  await db().query(
    `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'pricer', 'price_plan', $3, $4, '[]', $5)`,
    [id, pricer, `Price plan for ${PRICE_LEAD}`, JSON.stringify(data), at(29)],
  );

  const ev = async (task: string | null, agent: string, type: string, summary: string, secs: number) =>
    db().query(`INSERT INTO events (mission_id, task_id, agent, type, summary, cost_usd, created_at) VALUES ($1, $2, $3, $4, $5, 0, $6)`, [id, task, agent, type, summary, at(secs)]);
  await ev(null, "manager", "mission_started", "Test price mission started", 0.5);
  await ev(menu, "menu", "tool_call", "Test: menu agent reading a menu page", 15);
  await ev(pricer, "pricer", "tool_call", "Test: pricer building the plan", 25);
  await ev(null, "manager", "mission_finished", "Test price mission finished", 31);
  return id;
}

// The mission list shows only the newest OPS_LIMITS.listLimit missions. Test runs pile up, so a reused seeded
// mission can fall off the list. Move one "Test:" demo mission to the top (UPDATE only, nothing deleted).
export async function bumpToTop(id: string): Promise<void> {
  await db().query(`UPDATE missions SET created_at = now() WHERE id = $1 AND is_demo AND title LIKE 'Test:%'`, [id]);
}

// ---- Step 8: forecast and draft -----------------------------------------------------------------------------
export const FD_TITLE_FULL = "Test: forecast full";
export const FD_TITLE_ODD = "Test: forecast odd";
export const FD_TITLE_PLAIN = "Test: forecast plain";
export const FD_LEAD = "Test Forecast Fair";
export const FD_TEXT_HAZARD = "Dear <script>alert(1)</script> team,\n\n**not bold** and <b>not html</b>\n  indented line\nBye";
export const FD_FORECAST_LATTE = 137; // a made-up cup count that must never appear inside the draft
export const FD_UNKNOWN_ID = "00000000-0000-4000-8000-00000000f00d";

type FdOpts = {
  title: string;
  forecast: Record<string, unknown> | null; // data of the forecast finding, null = none
  draftText: string;
  paragraphFrom: "model" | "template";
  // which ids the draft records: "match" = the plan/forecast ids seeded here, "wrong" = ids not on the page, "none" = null
  planRef: "match" | "wrong" | "none";
  forecastRef: "match" | "wrong" | "none";
  withPlan: boolean;
  numbers: Record<string, unknown>;
  missing?: unknown; // data.missing of the draft, left out when undefined
  noDraft?: boolean; // save no draft finding (and no drafter task)
};

// Idempotent: found by title, the tasks and findings are added once and never deleted. All names are made up.
async function seedFd(o: FdOpts): Promise<string> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [o.title]);
  let id: string;
  let t0: number;
  if (found.rows[0]) {
    id = found.rows[0].id;
    t0 = new Date(found.rows[0].created_at).getTime();
  } else {
    t0 = Date.now() - 900_000;
    const ins = await db().query(
      `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
       VALUES ($1, 'Test: forecast prompt', 'done', true, $2, $2, $3) RETURNING id`,
      [o.title, new Date(t0), new Date(t0 + 40_000)],
    );
    id = ins.rows[0].id;
  }
  const at = (s: number) => new Date(t0 + s * 1000);
  const had = await db().query(`SELECT 1 FROM tasks WHERE mission_id = $1 AND agent = 'manager'`, [id]);
  if (had.rowCount! > 0) return id;

  const addTask = async (agent: string, kind: string, parent: string | null, from: number, to: number): Promise<string> =>
    (await db().query(
      `INSERT INTO tasks (mission_id, parent_task_id, agent, kind, input, status, created_at, started_at, finished_at)
       VALUES ($1, $2, $3, $4, '{}', 'done', $5, $5, $6) RETURNING id`,
      [id, parent, agent, kind, at(from), at(to)],
    )).rows[0].id;
  const manager = await addTask("manager", "plan_scouts", null, 1, 2);
  const tForecast = await addTask("forecaster", "forecast", manager, 31, 35);
  const tDraft = o.noDraft ? null : await addTask("drafter", "draft_application", manager, 36, 40);

  const lead = (await db().query(
    `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score, created_at)
     VALUES ($1, 'scout', 'event_lead', $2, $3, '[]', 0.7, $4) RETURNING id`,
    [id, FD_LEAD, JSON.stringify({ city: "Testville", start_date: "2027-05-02", event_type: "market", quotes_checked_on_page: true }), at(5)],
  )).rows[0].id;

  let planId: string | null = null;
  if (o.withPlan) {
    const tPricer = await addTask("pricer", "price_plan", manager, 21, 30);
    planId = (await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'pricer', 'price_plan', $3, $4, '[]', $5) RETURNING id`,
      [id, tPricer, `Price plan for ${FD_LEAD}`, JSON.stringify({ lead_id: lead, lead_name: FD_LEAD, city: "Testville", items: [], skipped: [] }), at(29)],
    )).rows[0].id;
  }
  let forecastId: string | null = null;
  if (o.forecast) {
    forecastId = (await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'forecaster', 'forecast', $3, $4, '[]', $5) RETURNING id`,
      [id, tForecast, `Forecast for ${FD_LEAD}`, JSON.stringify({ lead_id: lead, lead_name: FD_LEAD, ...o.forecast }), at(34)],
    )).rows[0].id;
  }
  const ref = (kind: "match" | "wrong" | "none", real: string | null) => (kind === "none" ? null : kind === "wrong" ? FD_UNKNOWN_ID : real);
  if (!o.noDraft) {
    await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'drafter', 'draft', $3, $4, '[]', $5)`,
      [id, tDraft, `Application for ${FD_LEAD}`, JSON.stringify({
        lead_id: lead, kind: "application", text: o.draftText, numbers_used: o.numbers, paragraph_from: o.paragraphFrom,
        ...(o.missing === undefined ? {} : { missing: o.missing }),
        inputs: { lead_id: lead, price_plan_id: ref(o.planRef, planId), forecast_id: ref(o.forecastRef, forecastId), profile_version: "demo-1" },
      }), at(39)],
    );
  }
  await db().query(`INSERT INTO events (mission_id, task_id, agent, type, summary, cost_usd, created_at) VALUES ($1, NULL, 'manager', 'mission_started', 'Test forecast mission started', 0, $2)`, [id, at(0.5)]);
  await db().query(`INSERT INTO events (mission_id, task_id, agent, type, summary, cost_usd, created_at) VALUES ($1, $2, 'forecaster', 'tool_call', 'Test: forecaster reading past events', 0, $3)`, [id, tForecast, at(32)]);
  await db().query(`INSERT INTO events (mission_id, task_id, agent, type, summary, cost_usd, created_at) VALUES ($1, $2, 'drafter', 'tool_call', 'Test: drafter writing the letter', 0, $3)`, [id, tDraft, at(37)]);
  await db().query(`INSERT INTO events (mission_id, task_id, agent, type, summary, cost_usd, created_at) VALUES ($1, NULL, 'manager', 'mission_finished', 'Test forecast mission finished', 0, $2)`, [id, at(41)]);
  return id;
}

const NUMBERS_FULL = { "price.latte": "$4.50", "lead.start_date": "2027-05-02", "price.cold brew": "$5.00", mystery_field: "42", ignored: 5 };

// Everything present; the draft links to the plan and forecast on the page; paragraph from the model.
export function seedForecastFull(): Promise<string> {
  return seedFd({
    title: FD_TITLE_FULL,
    forecast: {
      based_on: ["demo-001", "demo-002"],
      cups_by_drink: { latte: FD_FORECAST_LATTE, "cold brew": 61, "iced tea": 23, "zebra tea": 5 },
      total_cups: 226, peak_hour_cups: 48, staff_needed: 4,
      prep_list: ["latte: 137 cups", "cold brew: 61 cups"],
      baseline_same_event_last_time: { event_id: "demo-002", event_name: "Test Forecast Fair 2026", date: "2026-05-03", cups_by_drink: { latte: 120, "cold brew": 55, chai: 9 } },
      baseline_nearest_past_event: null,
      notes: ["based on only 2 past event(s)", "<b>note</b> stays literal"],
      assumptions: ["Demo assumption one", "Demo assumption two"],
    },
    draftText: "Dear organiser,\n\nWe would love to serve at your fair.\nLatte $4.50, cold brew $5.00.\n",
    paragraphFrom: "model", planRef: "match", forecastRef: "match", withPlan: true, numbers: NUMBERS_FULL,
  });
}

// No baseline, some null cells, hazard text in the draft, ids that are not on the page.
export function seedForecastOdd(): Promise<string> {
  return seedFd({
    title: FD_TITLE_ODD,
    forecast: {
      based_on: [],
      cups_by_drink: { latte: 77, "cold brew": -3, "iced tea": "x" },
      total_cups: null, peak_hour_cups: null, staff_needed: null,
      prep_list: [], notes: [], assumptions: [],
      baseline_same_event_last_time: null, baseline_nearest_past_event: null,
    },
    draftText: FD_TEXT_HAZARD,
    paragraphFrom: "model", planRef: "wrong", forecastRef: "wrong", withPlan: true, numbers: {},
  });
}

// Nearest-past-event baseline, template paragraph, no plan id, a forecast id with no forecast on the page.
export function seedForecastPlain(): Promise<string> {
  return seedFd({
    title: FD_TITLE_PLAIN,
    forecast: null,
    draftText: "Plain template letter.",
    paragraphFrom: "template", planRef: "none", forecastRef: "wrong", withPlan: false, numbers: { "lead.start_date": "2027-05-02" },
  });
}

export const FD_TITLE_INCOMPLETE = "Test: draft incomplete";
export const FD_TITLE_PLAN_ONLY = "Test: plan only";

// A draft saved without prices and forecast: data.missing = ["prices", "forecast"].
export function seedDraftIncomplete(): Promise<string> {
  return seedFd({
    title: FD_TITLE_INCOMPLETE, forecast: null, draftText: "Short letter with no figures.",
    paragraphFrom: "template", planRef: "none", forecastRef: "none", withPlan: false, numbers: {}, missing: ["prices", "forecast"],
  });
}

// Finished, has a price plan, but no forecast and no draft were saved.
export function seedPlanOnly(): Promise<string> {
  return seedFd({
    title: FD_TITLE_PLAN_ONLY, forecast: null, draftText: "", paragraphFrom: "model",
    planRef: "none", forecastRef: "none", withPlan: true, numbers: {}, noDraft: true,
  });
}

// A running mission with a running forecaster task and nothing saved yet. Call finishMission afterwards.
export async function seedForecastRunning(): Promise<string> {
  const now = Date.now();
  const ins = await db().query(
    `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at)
     VALUES ('Test: forecast running', 'Test: forecast running prompt', 'running', true, $1, $1) RETURNING id`,
    [new Date(now - 20_000)],
  );
  const id: string = ins.rows[0].id;
  await db().query(`INSERT INTO tasks (mission_id, agent, kind, input, status, created_at, started_at) VALUES ($1, 'forecaster', 'forecast', '{}', 'running', $2, $2)`, [id, new Date(now - 5_000)]);
  await addEvent(id, "mission_started", "Test forecast running started", 0, new Date(now - 10_000));
  return id;
}

// ---- Step 9: checker, approvals, scoreboard ------------------------------------------------------------------
export const AP_LEAD = "Test Approval Fair";
export const AP_TEXT = "Dear organiser,\n\nWe would love to serve at Test Approval Fair.\nLatte $4.50.\n";
export const AP_NOTE = "Test: owner note that must stay out of the event feed";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test helper: rows are read by column name
export async function sql(text: string, params: unknown[] = []): Promise<Record<string, any>[]> {
  return (await db().query(text, params)).rows;
}

type ApOpts = {
  verdict?: "passed" | "needs_human" | "retry";
  hash?: "match" | "wrong"; // wrong = text_sha256 of other text
  withApproval?: boolean;
  attempt?: number;
  problems?: { kind: string; text: string }[];
  // "other_draft": the check is a passed check of a different draft of the same mission (data.draft_id differs).
  checkOf?: "this_draft" | "other_draft";
};
export type ApSeed = { id: string; approvalId: string | null; draftId: string; checkId: string };

// A fresh is_demo "Test: approval" mission in waiting_approval with a draft, a check_result and (by default) one
// pending send_application approval whose hash matches the draft text. Never queued or running.
export async function seedApproval(o: ApOpts = {}): Promise<ApSeed> {
  const verdict = o.verdict ?? "passed";
  const attempt = o.attempt ?? 1;
  const t0 = Date.now() - 600_000;
  const at = (s: number) => new Date(t0 + s * 1000);
  const id: string = (await db().query(
    `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at)
     VALUES ('Test: approval', 'Test: approval prompt', 'waiting_approval', true, $1, $1) RETURNING id`, [at(0)],
  )).rows[0].id;
  const task = async (agent: string, kind: string, parent: string | null, from: number) =>
    (await db().query(
      `INSERT INTO tasks (mission_id, parent_task_id, agent, kind, input, status, created_at, started_at, finished_at)
       VALUES ($1, $2, $3, $4, '{}', 'done', $5, $5, $6) RETURNING id`, [id, parent, agent, kind, at(from), at(from + 1)],
    )).rows[0].id;
  const manager = await task("manager", "plan_scouts", null, 1);
  const tDraft = await task("drafter", "draft_application", manager, 10);
  const tCheck = await task("checker", "check_draft", manager, 12);
  const lead = (await db().query(
    `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score, created_at)
     VALUES ($1, 'scout', 'event_lead', $2, $3, '[]', 0.7, $4) RETURNING id`,
    [id, AP_LEAD, JSON.stringify({ city: "Testville", start_date: "2027-05-02", event_type: "market", quotes_checked_on_page: true }), at(5)],
  )).rows[0].id;
  const draftId: string = (await db().query(
    `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'drafter', 'draft', $3, $4, '[]', $5) RETURNING id`,
    [id, tDraft, attempt > 1 ? `Application for ${AP_LEAD} (attempt ${attempt})` : `Application for ${AP_LEAD}`, JSON.stringify({
      lead_id: lead, kind: "application", text: AP_TEXT, numbers_used: { "price.latte": "$4.50", "lead.start_date": "2027-05-02" },
      paragraph_from: "model", missing: [], attempt,
      inputs: { lead_id: lead, price_plan_id: null, forecast_id: null, profile_version: "demo-1" },
    }), at(11)],
  )).rows[0].id;
  let checkedDraft = draftId;
  if (o.checkOf === "other_draft") {
    checkedDraft = (await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'drafter', 'draft', $3, $4, '[]', $5) RETURNING id`,
      [id, tDraft, `Application for ${AP_LEAD} (older)`, JSON.stringify({ lead_id: lead, kind: "application", text: "Test: an older draft", numbers_used: {}, paragraph_from: "template", missing: [], attempt: 1 }), at(6)],
    )).rows[0].id;
  }
  const checkId: string = (await db().query(
    `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, created_at) VALUES ($1, $2, 'checker', 'check_result', $3, $4, '[]', $5) RETURNING id`,
    [id, tCheck, `Check for ${AP_LEAD}`, JSON.stringify({
      draft_id: checkedDraft, attempt, passed: verdict === "passed", verdict, problems: o.problems ?? [],
      checked: { "price.latte": "$4.50", "lead.start_date": "2027-05-02" },
    }), at(13)],
  )).rows[0].id;
  let approvalId: string | null = null;
  if (o.withApproval ?? (verdict === "passed")) {
    const sha = createHash("sha256").update(o.hash === "wrong" ? AP_TEXT + "tampered" : AP_TEXT, "utf8").digest("hex");
    approvalId = (await db().query(
      `INSERT INTO approvals (mission_id, task_id, kind, summary, payload, created_at)
       VALUES ($1, $2, 'send_application', $3, $4, $5) RETURNING id`,
      [id, tCheck, `Send the application for ${AP_LEAD}`, JSON.stringify({ draft_id: draftId, check_id: checkId, lead_id: lead, price_plan_id: null, text_sha256: sha, missing: [] }), at(14)],
    )).rows[0].id;
  }
  await db().query(`INSERT INTO events (mission_id, agent, type, summary, cost_usd, created_at) VALUES ($1, 'manager', 'mission_started', 'Test approval mission started', 0, $2)`, [id, at(0.5)]);
  await db().query(`INSERT INTO events (mission_id, task_id, agent, type, summary, cost_usd, created_at) VALUES ($1, $2, 'checker', 'tool_call', 'Test: checker reading the draft', 0, $3)`, [id, tCheck, at(12.5)]);
  return { id, approvalId, draftId, checkId };
}

// Safety net: any "Test: approval" demo mission still waiting is closed (UPDATE only).
export async function closeWaitingTestMissions(): Promise<void> {
  await db().query(`UPDATE missions SET status = 'cancelled', finished_at = now() WHERE title = 'Test: approval' AND is_demo AND status = 'waiting_approval'`);
}

// ---- Scoreboard, non-empty branch ------------------------------------------------------------------------------
// One finished is_demo = false "Test:" mission with a done scout task, a passed check_result and a pending approval,
// and no events (events are append-only and are never written for it). Removed by deleteRealTestMission in afterAll.
export async function seedRealTestMission(): Promise<string> {
  const id: string = (await db().query(
    `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
     VALUES ('Test: real scoreboard', 'Test: real scoreboard prompt', 'done', false, now(), now(), now()) RETURNING id`,
  )).rows[0].id;
  await db().query(
    `INSERT INTO tasks (mission_id, agent, kind, input, status, created_at, started_at, finished_at)
     VALUES ($1, 'scout', 'scout_region', '{}', 'done', now(), now(), now())`, [id],
  );
  await db().query(
    `INSERT INTO findings (mission_id, agent, kind, title, data, sources) VALUES ($1, 'checker', 'check_result', 'Test: check', $2, '[]')`,
    [id, JSON.stringify({ draft_id: "x", attempt: 1, passed: true, verdict: "passed", problems: [], checked: {} })],
  );
  await db().query(`INSERT INTO approvals (mission_id, kind, summary, payload) VALUES ($1, 'send_application', 'Test: approval row', '{}')`, [id]);
  return id;
}

// Deletes only a non-demo "Test: real scoreboard" mission by id (rows of the other tables go with it by ON DELETE CASCADE).
export async function deleteRealTestMission(id: string): Promise<void> {
  await db().query(`DELETE FROM missions WHERE id = $1 AND is_demo = false AND title = 'Test: real scoreboard'`, [id]);
}

// Safety net for a run that died before afterAll.
export async function deleteStrayRealTestMissions(): Promise<void> {
  await db().query(`DELETE FROM missions WHERE is_demo = false AND title = 'Test: real scoreboard' AND status = 'done'`);
}

// ---- Step 11: replay and map (D-040) ------------------------------------------------------------------------------
export const RP_TITLE = "Test: replay";
export const RP_BIG_TITLE = "Test: replay big";
export const RP_SECRET = "Test: secret replay payload";
export const RP_LEADS = {
  known: "Test Replay Known", // city "  Richmond, VA " (spaces on purpose), region richmond -> solid pin
  approx: "Test Replay Approx", // unknown city, region dc_nova -> hollow pin
  nowhere: "Test Replay Nowhere", // unknown city, no region -> "Not on the map" list
  dup: "Test Replay Dup", // listed as a duplicate by the merge event -> fades at the merge
  taskRegion: "Test Replay TaskRegion", // no city, region only on the scout task -> hollow pin
} as const;

// Seconds after t0 for each event, in id order. Event 3 goes BACKWARDS (3 after 5), event 8 follows a 91 s gap.
// Mission time (running maximum): 0 5 5 6 7 8 9 100 101. Replay time (gaps capped at 10 s): 0 5 5 6 7 8 9 19 20.
export const RP_EVENT_SECONDS = [0, 5, 3, 6, 7, 8, 9, 100, 101] as const;
export const RP_REPLAY_MS = [0, 5000, 5000, 6000, 7000, 8000, 9000, 19000, 20000] as const;
export const RP_COST = 0.01234; // one event with a model: the number replay must never change

export type RpSeed = { id: string; eventIds: string[]; leads: Record<keyof typeof RP_LEADS, string> };

// Idempotent (found by title): a finished demo mission with events, a scout task and five leads.
export async function seedReplay(): Promise<RpSeed> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [RP_TITLE]);
  let id: string;
  let t0: number;
  if (found.rows[0]) {
    id = found.rows[0].id;
    t0 = new Date(found.rows[0].created_at).getTime();
  } else {
    t0 = Date.now() - 3_600_000;
    id = (await db().query(
      `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
       VALUES ($1, 'Test: replay prompt', 'done', true, $2, $2, $3) RETURNING id`,
      [RP_TITLE, new Date(t0), new Date(t0 + 101_000)],
    )).rows[0].id;
  }
  const at = (s: number) => new Date(t0 + s * 1000);
  if ((await db().query(`SELECT 1 FROM events WHERE mission_id = $1 LIMIT 1`, [id])).rowCount === 0) {
    const task = (await db().query(
      `INSERT INTO tasks (mission_id, agent, kind, input, status, created_at, started_at, finished_at)
       VALUES ($1, 'scout', 'scout_region', $2, 'done', $3, $3, $4) RETURNING id`,
      [id, JSON.stringify({ region: "richmond", request: RP_SECRET }), at(0), at(9)],
    )).rows[0].id;
    const lead = async (title: string, data: unknown, secs: number, taskId: string | null = null): Promise<string> =>
      (await db().query(
        `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, score, created_at)
         VALUES ($1, $2, 'scout', 'event_lead', $3, $4, $5, 0.7, $6) RETURNING id`,
        [id, taskId, title, JSON.stringify(data), JSON.stringify([{ url: "https://example.test/x", quote: RP_SECRET }]), at(secs)],
      )).rows[0].id;
    // Findings are saved at the same second as the event they should appear at, so the first event (in id order) with
    // created_at >= the finding's is that event.
    await lead(RP_LEADS.known, { city: "  Richmond, VA ", region: "richmond", secret: RP_SECRET }, 6);
    await lead(RP_LEADS.approx, { city: "Testville", region: "dc_nova" }, 7);
    await lead(RP_LEADS.nowhere, { city: "Testville" }, 8);
    const dup = await lead(RP_LEADS.dup, { city: "Charlottesville", region: "cville" }, 9);
    await lead(RP_LEADS.taskRegion, {}, 9, task);
    const ev = async (agent: string, type: string, summary: string, payload: unknown, secs: number, model: string | null = null, cost = 0) =>
      db().query(
        `INSERT INTO events (mission_id, agent, type, summary, payload, model, cost_usd, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, agent, type, summary, JSON.stringify(payload), model, cost, at(secs)],
      );
    const S = RP_EVENT_SECONDS;
    await ev("manager", "mission_started", "Test replay: mission started", {}, S[0]);
    await ev("scout", "tool_call", "Test replay: search", { q: RP_SECRET }, S[1], "test-model", RP_COST);
    await ev("scout", "tool_call", "Test replay: backwards timestamp", {}, S[2]);
    await ev("scout", "finding", "Test replay: lead known", {}, S[3]);
    await ev("scout", "finding", "Test replay: lead approx", {}, S[4]);
    await ev("scout", "finding", "Test replay: lead nowhere", {}, S[5]);
    await ev("scout", "finding", "Test replay: lead dup", {}, S[6]);
    await ev("manager", "handoff", "Test replay: merged 5 leads into 4", { from: "scout", to: "manager", found: 5, duplicates: [{ id: dup, name: RP_LEADS.dup, duplicate_of: "x", rule: "same name" }] }, S[7]);
    await ev("manager", "mission_finished", "Test replay: mission finished", {}, S[8]);
  }
  const eventIds = (await db().query(`SELECT id FROM events WHERE mission_id = $1 ORDER BY id`, [id])).rows.map((r) => String(r.id));
  const leads = {} as Record<keyof typeof RP_LEADS, string>;
  for (const k of Object.keys(RP_LEADS) as (keyof typeof RP_LEADS)[]) {
    leads[k] = (await db().query(`SELECT id FROM findings WHERE mission_id = $1 AND title = $2`, [id, RP_LEADS[k]])).rows[0].id;
  }
  return { id, eventIds, leads };
}

export const RP_BIG_EVENTS = 5001; // one more than REPLAY_LIMITS.maxEvents

// Idempotent: a finished demo mission with 5001 events (the last one is the manager's merge) and two leads, one saved
// before the cap and one saved at the 5001st event (past the cap).
export async function seedReplayBig(): Promise<{ id: string; early: string; late: string; dup: string }> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [RP_BIG_TITLE]);
  let id: string;
  let t0: number;
  if (found.rows[0]) {
    id = found.rows[0].id;
    t0 = new Date(found.rows[0].created_at).getTime();
  } else {
    t0 = Date.now() - 7_200_000;
    id = (await db().query(
      `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
       VALUES ($1, 'Test: replay big prompt', 'done', true, $2, $2, $3) RETURNING id`,
      [RP_BIG_TITLE, new Date(t0), new Date(t0 + 120_000)],
    )).rows[0].id;
  }
  if ((await db().query(`SELECT 1 FROM events WHERE mission_id = $1 LIMIT 1`, [id])).rowCount === 0) {
    const lead = async (title: string, secs: number): Promise<string> =>
      (await db().query(
        `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score, created_at)
         VALUES ($1, 'scout', 'event_lead', $2, '{"city":"Richmond"}', '[]', 0.5, $3) RETURNING id`,
        [id, title, new Date(t0 + secs * 1000)],
      )).rows[0].id;
    await lead("Test Big Early", 0.03);
    const late = await lead("Test Big Late", 60);
    // 5000 events 10 ms apart (replay time 50 s), then the merge event 60 s in: the 5001st, past the cap.
    await db().query(
      `INSERT INTO events (mission_id, agent, type, summary, created_at)
       SELECT $1, 'scout', 'tool_call', 'Test big: step ' || g, $2::timestamptz + (g * interval '10 milliseconds') FROM generate_series(1, 5000) g ORDER BY g`,
      [id, new Date(t0)],
    );
    await db().query(
      `INSERT INTO events (mission_id, agent, type, summary, payload, created_at) VALUES ($1, 'manager', 'handoff', 'Test big: merge', $2, $3)`,
      [id, JSON.stringify({ from: "scout", to: "manager", found: 2, duplicates: [{ id: late, name: "Test Big Late", duplicate_of: "x", rule: "r" }] }), new Date(t0 + 60_000)],
    );
  }
  const q = async (t: string) => (await db().query(`SELECT id FROM findings WHERE mission_id = $1 AND title = $2`, [id, t])).rows[0].id as string;
  return { id, early: await q("Test Big Early"), late: await q("Test Big Late"), dup: await q("Test Big Late") };
}

export async function replayCosts(missionId: string): Promise<{ mission: number; overall: number }> {
  const m = await db().query(`SELECT COALESCE(SUM(cost_usd), 0) AS s FROM events WHERE mission_id = $1 AND model IS NOT NULL`, [missionId]);
  const o = await db().query(`SELECT COALESCE(SUM(cost_usd), 0) AS s FROM events WHERE model IS NOT NULL`);
  return { mission: Number(m.rows[0].s), overall: Number(o.rows[0].s) };
}

// ---- Step 12: cafe view of a replay (D-041) -----------------------------------------------------------------------
export const CF_TITLE = "Test: cafe replay";
export const CF_SECRET = "Test: secret cafe payload";
export const CF_LEAD = "Test Cafe Lead";
export const CF_COST = 0.00321;
// Seconds after t0 per event, in id order. Gaps stay under 10 s so replay time equals mission time.
export const CF_EVENT_SECONDS = [0, 1, 2, 3, 6, 7.5, 8, 9, 10, 10.5, 11, 11.5, 12, 12.5, 13, 14] as const;
export type CfSeed = { id: string; eventIds: string[]; leadId: string };

// Idempotent (found by title): a finished is_demo mission with one scout task (started, tool call with a model, finding,
// finished), a handoff with an unknown name (chef -> owner), the merge handoff scout -> manager, manager -> analyst,
// an analyst task, five more agents starting (menu goes outside), one lead pin (Richmond) and the mission end.
export async function seedCafeReplay(): Promise<CfSeed> {
  const found = await db().query(`SELECT id, created_at FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [CF_TITLE]);
  let id: string;
  let t0: number;
  if (found.rows[0]) {
    id = found.rows[0].id;
    t0 = new Date(found.rows[0].created_at).getTime();
  } else {
    t0 = Date.now() - 3_000_000;
    id = (await db().query(
      `INSERT INTO missions (title, prompt, status, is_demo, created_at, started_at, finished_at)
       VALUES ($1, 'Test: cafe replay prompt', 'done', true, $2, $2, $3) RETURNING id`,
      [CF_TITLE, new Date(t0), new Date(t0 + 14_000)],
    )).rows[0].id;
  }
  const at = (s: number) => new Date(t0 + s * 1000);
  if ((await db().query(`SELECT 1 FROM events WHERE mission_id = $1 LIMIT 1`, [id])).rowCount === 0) {
    const task = async (agent: string, kind: string, input: unknown, from: number, to: number): Promise<string> =>
      (await db().query(
        `INSERT INTO tasks (mission_id, agent, kind, input, status, created_at, started_at, finished_at)
         VALUES ($1, $2, $3, $4, 'done', $5, $5, $6) RETURNING id`,
        [id, agent, kind, JSON.stringify(input), at(from), at(to)],
      )).rows[0].id;
    const scout = await task("scout", "scout_region", { region: "richmond" }, 1, 6);
    const analyst = await task("analyst", "score_event", {}, 9, 11);
    const lead = (await db().query(
      `INSERT INTO findings (mission_id, task_id, agent, kind, title, data, sources, score, created_at)
       VALUES ($1, $2, 'scout', 'event_lead', $3, $4, '[]', 0.8, $5) RETURNING id`,
      [id, scout, CF_LEAD, JSON.stringify({ city: "Richmond", region: "richmond", secret: CF_SECRET }), at(3)],
    )).rows[0].id as string;
    const S = CF_EVENT_SECONDS;
    const ev = async (task_id: string | null, agent: string, type: string, summary: string, payload: unknown, secs: number, model: string | null = null, cost = 0) =>
      db().query(
        `INSERT INTO events (mission_id, task_id, agent, type, summary, payload, model, cost_usd, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [id, task_id, agent, type, summary, JSON.stringify(payload), model, cost, at(secs)],
      );
    await ev(null, "manager", "mission_started", "Test cafe: mission started", {}, S[0]);
    await ev(scout, "scout", "task_started", "Test cafe: scout leaves for Richmond", {}, S[1]);
    await ev(scout, "scout", "tool_call", "Test cafe: scout searches", { q: CF_SECRET }, S[2], "test-model", CF_COST);
    await ev(scout, "scout", "finding", "Test cafe: scout found a lead", { finding_id: lead }, S[3]);
    await ev(scout, "scout", "task_finished", "Test cafe: scout is back", {}, S[4]);
    await ev(null, "manager", "handoff", "Test cafe: unknown names", { from: "chef", to: "owner", secret: CF_SECRET }, S[5]);
    await ev(null, "manager", "handoff", "Test cafe: scouts hand leads to the manager", { from: "scout", to: "manager", found: 1, duplicates: [] }, S[6]);
    await ev(null, "manager", "handoff", "Test cafe: manager hands leads to the analyst", { from: "manager", to: "analyst" }, S[7]);
    await ev(analyst, "analyst", "task_started", "Test cafe: analyst scores the lead", {}, S[8]);
    // Five more characters start work, so one moment has many characters busy (the draw-call test measures there).
    await ev(null, "menu", "task_started", "Test cafe: menu agent leaves to read menus", {}, S[9]);
    await ev(null, "pricer", "task_started", "Test cafe: pricer starts", {}, S[10]);
    await ev(null, "forecaster", "task_started", "Test cafe: forecaster starts", {}, S[11]);
    await ev(null, "drafter", "task_started", "Test cafe: drafter starts", {}, S[12]);
    await ev(null, "checker", "task_started", "Test cafe: checker starts", {}, S[13]);
    await ev(analyst, "analyst", "task_finished", "Test cafe: analyst is done", {}, S[14]);
    await ev(null, "manager", "mission_finished", "Test cafe: mission finished", {}, S[15]);
  }
  const eventIds = (await db().query(`SELECT id FROM events WHERE mission_id = $1 ORDER BY id`, [id])).rows.map((r) => String(r.id));
  const leadId = (await db().query(`SELECT id FROM findings WHERE mission_id = $1 AND title = $2`, [id, CF_LEAD])).rows[0].id as string;
  return { id, eventIds, leadId };
}
