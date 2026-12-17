import "server-only";
import type {
  AgentTaskView,
  DraftView,
  ForecastView,
  MenuItemView,
  PricePlanView,
  EventScoreView,
  Finding,
  MergeView,
  Mission,
  NewMissionRequest,
  OpsEvent,
  ScoutView,
  SpendBudget,
} from "../../contracts/ops.ts";
import { OPS_LIMITS } from "../../contracts/ops.ts";
import { getPool } from "./db.ts";
import {
  citedMenuItemIds,
  toAgentTask,
  toDraft,
  toEventScore,
  toFinding,
  toForecast,
  toMenuItem,
  toMergeView,
  toMission,
  toOpsEvent,
  toPricePlan,
  toScoutView,
} from "./rows.ts";

// Leads the manager merged into another are listed in its merge event's payload.duplicates[].id.
// This is the one place the server reads a payload (ids only); a non-array duplicates field counts as [].
// Uses the outer alias f (a findings row) and, for the mission, f.mission_id.
const NOT_DUPLICATE = `NOT EXISTS (SELECT 1 FROM events e,
    jsonb_array_elements(CASE WHEN jsonb_typeof(e.payload->'duplicates') = 'array'
      THEN e.payload->'duplicates' ELSE '[]'::jsonb END) d
  WHERE e.mission_id = f.mission_id AND e.type = 'handoff' AND e.agent = 'manager'
    AND e.payload->>'from' = 'scout' AND e.payload->>'to' = 'manager' AND d->>'id' = f.id::text)`;

const MISSION_COLUMNS = `m.id, m.title, m.prompt, m.status, m.is_demo, m.created_at, m.started_at, m.finished_at,
  (SELECT COALESCE(SUM(e.cost_usd), 0) FROM events e WHERE e.mission_id = m.id) AS cost_usd,
  (SELECT COUNT(*) FROM findings f WHERE f.mission_id = m.id AND f.kind = 'event_lead' AND ${NOT_DUPLICATE}) AS lead_count`;

const BUSY_SQL = `SELECT EXISTS (SELECT 1 FROM missions WHERE status = 'running'
  OR (status = 'queued' AND created_at > now() - make_interval(mins => $1))) AS busy`;

export async function listMissions(): Promise<Mission[]> {
  const res = await getPool().query(
    `SELECT ${MISSION_COLUMNS} FROM missions m ORDER BY m.created_at DESC LIMIT $1`,
    [OPS_LIMITS.listLimit],
  );
  return res.rows.map(toMission);
}

export async function getMission(id: string): Promise<Mission | null> {
  const res = await getPool().query(`SELECT ${MISSION_COLUMNS} FROM missions m WHERE m.id = $1`, [id]);
  return res.rows[0] ? toMission(res.rows[0]) : null;
}

// Never selects payload: it can hold fetched web text (the one exception is mergeFor, ids and rule text only).
export async function eventsAfter(id: string, afterId: string): Promise<OpsEvent[]> {
  const res = await getPool().query(
    `SELECT id, agent, type, summary, cost_usd, created_at, task_id FROM events
     WHERE mission_id = $1 AND id > $2 ORDER BY id`,
    [id, afterId],
  );
  return res.rows.map(toOpsEvent);
}

export async function findingsFor(id: string): Promise<Finding[]> {
  const res = await getPool().query(
    `SELECT f.id, f.kind, f.title, f.data, f.sources, f.score FROM findings f
     WHERE f.mission_id = $1 AND f.kind = 'event_lead' AND ${NOT_DUPLICATE} ORDER BY f.created_at, f.id`,
    [id],
  );
  return res.rows.map(toFinding);
}

export async function scoutsFor(id: string): Promise<ScoutView[]> {
  const res = await getPool().query(
    `SELECT t.id, t.status, t.input, t.started_at, t.finished_at,
       (SELECT COUNT(*) FROM findings f WHERE f.task_id = t.id AND f.kind = 'event_lead') AS leads_found
     FROM tasks t WHERE t.mission_id = $1 AND t.agent = 'scout' ORDER BY t.created_at, t.id`,
    [id],
  );
  return res.rows.map(toScoutView);
}

// Newest merge event only. Reads its payload (ids, counts, rule text), never sends it.
export async function mergeFor(id: string): Promise<MergeView | null> {
  const pool = getPool();
  const ev = await pool.query(
    `SELECT payload FROM events WHERE mission_id = $1 AND type = 'handoff' AND agent = 'manager'
       AND payload->>'from' = 'scout' AND payload->>'to' = 'manager' ORDER BY id DESC LIMIT 1`,
    [id],
  );
  if (!ev.rows[0]) return null;
  const [titles, count] = await Promise.all([
    pool.query(`SELECT id, title FROM findings WHERE mission_id = $1 AND kind = 'event_lead'`, [id]),
    pool.query(`SELECT COUNT(*) AS n FROM findings WHERE mission_id = $1 AND kind = 'event_lead'`, [id]),
  ]);
  const byId = new Map<string, string>();
  for (const r of titles.rows) byId.set(String(r.id), String(r.title ?? ""));
  return toMergeView(ev.rows[0].payload, byId, Number(count.rows[0].n));
}

export async function scoresFor(id: string): Promise<EventScoreView[]> {
  const res = await getPool().query(
    `SELECT id, title, data, score FROM findings WHERE mission_id = $1 AND kind = 'event_score' ORDER BY created_at, id`,
    [id],
  );
  return res.rows.map(toEventScore);
}

// Step 7. None of these select events.payload.
export async function agentTasksFor(id: string): Promise<AgentTaskView[]> {
  const res = await getPool().query(
    `SELECT id, agent, status, started_at, finished_at FROM tasks
     WHERE mission_id = $1 AND agent IN ('menu', 'pricer', 'forecaster', 'drafter') ORDER BY created_at, id`,
    [id],
  );
  return res.rows.map(toAgentTask);
}

// Menu items and the price plan, mapped together: the plan says which menu items it cites, and the items resolve into the plan.
export async function menuAndPlanFor(id: string): Promise<{ menuItems: MenuItemView[]; pricePlan: PricePlanView | null }> {
  const pool = getPool();
  const [plan, menu] = await Promise.all([
    pool.query(
      `SELECT id, title, data, sources FROM findings WHERE mission_id = $1 AND kind = 'price_plan'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [id],
    ),
    pool.query(
      `SELECT id, title, data, sources FROM findings WHERE mission_id = $1 AND kind = 'menu_item' ORDER BY created_at, id`,
      [id],
    ),
  ]);
  const planRow = plan.rows[0];
  const cited = citedMenuItemIds(planRow ? planRow.data : null);
  const menuItems: MenuItemView[] = menu.rows.map((r) => toMenuItem(r, cited));
  const byId = new Map(menuItems.map((m) => [m.id, m]));
  return { menuItems, pricePlan: planRow ? toPricePlan(planRow, byId) : null };
}

// Step 8. Newest forecast and newest draft of the mission. Selects findings only, never events.payload.
export async function forecastAndDraftFor(id: string): Promise<{ forecast: ForecastView | null; draft: DraftView | null }> {
  const pool = getPool();
  const [fc, dr] = await Promise.all([
    pool.query(
      `SELECT id, title, data FROM findings WHERE mission_id = $1 AND kind = 'forecast'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [id],
    ),
    pool.query(
      `SELECT id, title, data FROM findings WHERE mission_id = $1 AND kind = 'draft'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [id],
    ),
  ]);
  return {
    forecast: fc.rows[0] ? toForecast(fc.rows[0]) : null,
    draft: dr.rows[0] ? toDraft(dr.rows[0]) : null,
  };
}

// Same SQL as cafe_agents.db.model_spend_since.
export async function spendBudget(): Promise<SpendBudget> {
  const res = await getPool().query(
    `SELECT COALESCE(SUM(cost_usd), 0) AS spent FROM events WHERE model IS NOT NULL AND created_at >= $1`,
    [OPS_LIMITS.spendSince],
  );
  const spent = Number(res.rows[0].spent);
  return {
    limitUsd: OPS_LIMITS.spendLimitUsd,
    spentUsd: spent,
    remainingUsd: OPS_LIMITS.spendLimitUsd - spent,
    since: OPS_LIMITS.spendSince,
  };
}

export async function isBusy(): Promise<boolean> {
  const res = await getPool().query(BUSY_SQL, [OPS_LIMITS.queuedExpiresMinutes]);
  return res.rows[0].busy === true;
}

// Busy check and insert in one transaction under an advisory lock, so two clicks cannot both pass.
export async function insertQueuedMission(
  req: NewMissionRequest,
): Promise<{ mission: Mission } | { refused: "busy" | "no_budget" }> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ops_new_mission'))");
    const busy = await client.query(BUSY_SQL, [OPS_LIMITS.queuedExpiresMinutes]);
    if (busy.rows[0].busy === true) {
      await client.query("ROLLBACK");
      return { refused: "busy" };
    }
    if (!req.isDemo) {
      const sp = await client.query(
        `SELECT COALESCE(SUM(cost_usd), 0) AS spent FROM events WHERE model IS NOT NULL AND created_at >= $1`,
        [OPS_LIMITS.spendSince],
      );
      if (OPS_LIMITS.spendLimitUsd - Number(sp.rows[0].spent) < OPS_LIMITS.missionLimitUsd) {
        await client.query("ROLLBACK");
        return { refused: "no_budget" };
      }
    }
    const ins = await client.query(
      `INSERT INTO missions (title, prompt, status, is_demo) VALUES ($1, $2, 'queued', $3) RETURNING id`,
      [OPS_LIMITS.titlePrefix + req.request, req.request, req.isDemo],
    );
    await client.query("COMMIT");
    const mission = await getMission(ins.rows[0].id);
    return { mission: mission as Mission };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
