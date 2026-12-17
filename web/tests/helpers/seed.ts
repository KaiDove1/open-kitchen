// Test-only database helper. Inserts demo missions titled "Test: ..." and never deletes anything.
// The connection string is read from web/.env.local and is never printed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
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
