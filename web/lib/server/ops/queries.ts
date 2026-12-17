import "server-only";
import type { EventScoreView, Finding, Mission, NewMissionRequest, OpsEvent, SpendBudget } from "../../contracts/ops.ts";
import { OPS_LIMITS } from "../../contracts/ops.ts";
import { getPool } from "./db.ts";
import { toEventScore, toFinding, toMission, toOpsEvent } from "./rows.ts";

const MISSION_COLUMNS = `m.id, m.title, m.prompt, m.status, m.is_demo, m.created_at, m.started_at, m.finished_at,
  (SELECT COALESCE(SUM(e.cost_usd), 0) FROM events e WHERE e.mission_id = m.id) AS cost_usd,
  (SELECT COUNT(*) FROM findings f WHERE f.mission_id = m.id AND f.kind = 'event_lead') AS lead_count`;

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

// Never selects payload: it can hold fetched web text.
export async function eventsAfter(id: string, afterId: string): Promise<OpsEvent[]> {
  const res = await getPool().query(
    `SELECT id, agent, type, summary, cost_usd, created_at FROM events
     WHERE mission_id = $1 AND id > $2 ORDER BY id`,
    [id, afterId],
  );
  return res.rows.map(toOpsEvent);
}

export async function findingsFor(id: string): Promise<Finding[]> {
  const res = await getPool().query(
    `SELECT id, kind, title, data, sources, score FROM findings WHERE mission_id = $1 AND kind = 'event_lead' ORDER BY created_at, id`,
    [id],
  );
  return res.rows.map(toFinding);
}

export async function scoresFor(id: string): Promise<EventScoreView[]> {
  const res = await getPool().query(
    `SELECT id, title, data, score FROM findings WHERE mission_id = $1 AND kind = 'event_score' ORDER BY created_at, id`,
    [id],
  );
  return res.rows.map(toEventScore);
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
      if (OPS_LIMITS.spendLimitUsd - Number(sp.rows[0].spent) < OPS_LIMITS.taskLimitUsd) {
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
