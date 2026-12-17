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

// One finished demo mission, reused between runs (found by title) so the table does not fill with copies.
export async function seedDone(): Promise<string> {
  const found = await db().query(`SELECT id FROM missions WHERE title = $1 AND is_demo AND status = 'done' ORDER BY created_at DESC LIMIT 1`, [SEEDED_TITLE]);
  if (found.rows[0]) return found.rows[0].id;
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
  await addEvent(id, "error", ERROR_SUMMARY, 0, at(3));
  await addEvent(id, "mission_finished", "Test mission finished", 0, at(4));
  const lead = (title: string, score: number, sources: unknown) =>
    db().query(
      `INSERT INTO findings (mission_id, agent, kind, title, data, sources, score) VALUES ($1, 'scout', 'event_lead', $2, $3, $4, $5)`,
      [id, title, JSON.stringify({ city: "Testville", start_date: "2026-03-14", event_type: "market", application_url: BAD_URL, quotes_checked_on_page: true }), JSON.stringify(sources), score],
    );
  await lead("Test Lead Good", 0.9, [{ url: "https://example.com/good", quote: "a quote" }]);
  await lead("Test Lead Bad Link", 0.5, [{ url: BAD_URL, quote: "bad" }]);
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
