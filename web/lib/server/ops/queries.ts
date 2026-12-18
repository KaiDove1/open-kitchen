import "server-only";
import type {
  AgentTaskView,
  ApprovalDecisionRequest,
  ApprovalDecisionResponse,
  ApprovalView,
  CheckView,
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
import { APPROVAL_DECIDED_SUMMARIES, MISSION_TITLE_PREFIXES, OPS_LIMITS } from "../../contracts/ops.ts";
import { getPool } from "./db.ts";
import {
  citedMenuItemIds,
  toAgentTask,
  toApproval,
  toCheck,
  toDraft,
  toEventScore,
  toFinding,
  toForecast,
  toMenuItem,
  toMergeView,
  toMission,
  toOpsEvent,
  toPricePlan,
  toReplayEvent,
  toReplayMission,
  toReplayPins,
  toScoutView,
} from "./rows.ts";
import type { ReplayBundle } from "../../contracts/replay.ts";
import { REPLAY_LIMITS } from "../../contracts/replay.ts";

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

// Never selects payload whole: it can hold fetched web text (exceptions: mergeFor, ids and rule text only; replayFor,
// the 'from' and 'to' keys of handoff events only, D-041).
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
     WHERE mission_id = $1 AND agent IN ('menu', 'pricer', 'forecaster', 'drafter', 'checker') ORDER BY created_at, id`,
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

// Step 9. Newest check_result and newest approvals row of the mission. The approval's payload is read for ids and the
// hash only (rows.toApproval); the draft text is read only to compare its hash and is never sent.
export async function checkAndApprovalFor(id: string): Promise<{ check: CheckView | null; approval: ApprovalView | null }> {
  const pool = getPool();
  const [ck, ap] = await Promise.all([
    pool.query(
      `SELECT id, data FROM findings WHERE mission_id = $1 AND kind = 'check_result'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [id],
    ),
    pool.query(
      `SELECT a.id, a.kind, a.summary, a.status, a.created_at, a.decided_at, a.decided_by, a.note, a.payload,
         f.data->>'text' AS draft_text, c.kind AS check_kind, c.data AS check_data
       FROM approvals a LEFT JOIN findings f
         ON f.id::text = a.payload->>'draft_id' AND f.mission_id = a.mission_id AND f.kind = 'draft'
         LEFT JOIN findings c
         ON c.id::text = a.payload->>'check_id' AND c.mission_id = a.mission_id AND c.kind = 'check_result'
       WHERE a.mission_id = $1 ORDER BY a.created_at DESC, a.id DESC LIMIT 1`,
      [id],
    ),
  ]);
  const row = ap.rows[0];
  return {
    check: ck.rows[0] ? toCheck(ck.rows[0]) : null,
    approval: row ? toApproval(row, typeof row.draft_text === "string" ? row.draft_text : null, checkOf(row)) : null,
  };
}

// Step 11 (D-040, D-041). One bundle for the replay. Never selects events.payload, findings.data or findings.sources
// whole. From events.payload it reads exactly two keys, 'from' and 'to', for handoff events only (the cafe's handoff
// line). Otherwise only data->>'city', data->>'region', the scout task's input->>'region', and (the merge exception, like mergeFor)
// the ids in the newest merge event's payload.duplicates.
export async function replayFor(id: string): Promise<ReplayBundle | null> {
  const mission = await getMission(id);
  if (!mission) return null;
  const pool = getPool();
  // These queries run on separate pool connections, so for a running mission COUNT can differ slightly from the events slice; truncated/totalEvents are informational only.
  const [evs, total, pinRows, mergeRes] = await Promise.all([
    pool.query(
      `SELECT id, agent, type, summary, created_at, task_id,
         CASE WHEN type = 'handoff' THEN payload->>'from' END AS handoff_from,
         CASE WHEN type = 'handoff' THEN payload->>'to' END AS handoff_to,
         CASE WHEN type IN ('tool_call','tool_result') THEN payload->>'tool' END AS tool
       FROM events
       WHERE mission_id = $1 ORDER BY id LIMIT $2`,
      [id, REPLAY_LIMITS.maxEvents + 1],
    ),
    pool.query(`SELECT COUNT(*) AS n FROM events WHERE mission_id = $1`, [id]),
    pool.query(
      `SELECT f.id, f.title,
         CASE WHEN jsonb_typeof(f.data->'city') = 'string' THEN NULLIF(left(btrim(f.data->>'city'), 80), '') END AS city,
         CASE WHEN jsonb_typeof(f.data->'region') = 'string' THEN f.data->>'region' END AS data_region,
         t.input->>'region' AS task_region,
         a.id AS at_event_id
       FROM findings f
         LEFT JOIN tasks t ON t.id = f.task_id
         LEFT JOIN LATERAL (SELECT e.id FROM events e
           WHERE e.mission_id = f.mission_id AND e.created_at >= f.created_at ORDER BY e.id LIMIT 1) a ON true
       WHERE f.mission_id = $1 AND f.kind = 'event_lead' ORDER BY f.created_at, f.id`,
      [id],
    ),
    pool.query(
      `SELECT e.id, COALESCE((SELECT jsonb_agg(d->>'id')
           FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.payload->'duplicates') = 'array'
             THEN e.payload->'duplicates' ELSE '[]'::jsonb END) d
           WHERE jsonb_typeof(d) = 'object' AND d->>'id' IS NOT NULL), '[]'::jsonb) AS duplicate_ids
       FROM events e WHERE e.mission_id = $1 AND e.type = 'handoff' AND e.agent = 'manager'
         AND e.payload->>'from' = 'scout' AND e.payload->>'to' = 'manager' ORDER BY e.id DESC LIMIT 1`,
      [id],
    ),
  ]);
  const truncated = evs.rows.length > REPLAY_LIMITS.maxEvents;
  const events = evs.rows.slice(0, REPLAY_LIMITS.maxEvents).map(toReplayEvent);
  const m = mergeRes.rows[0];
  const merge = m
    ? {
        eventId: String(m.id),
        duplicateIds: Array.isArray(m.duplicate_ids) ? m.duplicate_ids.filter((x: unknown): x is string => typeof x === "string") : [],
      }
    : null;
  return {
    mission: toReplayMission(mission),
    events,
    pins: toReplayPins(pinRows.rows, events, merge),
    truncated,
    totalEvents: Number(total.rows[0].n),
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

// The joined check_result finding of an approvals row, or null when payload.check_id names none in this mission.
function checkOf(row: { check_kind?: unknown; check_data?: unknown }): { kind: unknown; data: unknown } | null {
  return row.check_kind == null ? null : { kind: row.check_kind, data: row.check_data };
}

// On a failure, roll back. If the rollback fails too the connection is broken: release(err) makes the pool destroy it.
async function rollbackOrBreak(client: { query: (q: string) => Promise<unknown> }, err: unknown): Promise<Error | undefined> {
  try {
    await client.query("ROLLBACK");
    return undefined;
  } catch {
    return err instanceof Error ? err : new Error("connection broken");
  }
}

export type DecideResult =
  | { ok: ApprovalDecisionResponse }
  | { refused: "not_found" | "already_decided" | "text_changed" | "check_not_passed" };

// The one write the website makes besides queueing a mission. One transaction; every refusal rolls back.
export async function decideApproval(id: string, req: ApprovalDecisionRequest): Promise<DecideResult> {
  const client = await getPool().connect();
  let releaseErr: Error | undefined;
  try {
    await client.query("BEGIN");
    const sel = await client.query(
      `SELECT a.id, a.kind, a.summary, a.status, a.created_at, a.decided_at, a.decided_by, a.note, a.payload,
         m.status AS mission_status, f.data->>'text' AS draft_text, c.kind AS check_kind, c.data AS check_data
       FROM approvals a JOIN missions m ON m.id = a.mission_id
         LEFT JOIN findings f ON f.id::text = a.payload->>'draft_id' AND f.mission_id = a.mission_id AND f.kind = 'draft'
         LEFT JOIN findings c ON c.id::text = a.payload->>'check_id' AND c.mission_id = a.mission_id AND c.kind = 'check_result'
       WHERE a.id = $1 FOR UPDATE OF a, m`,
      [id],
    );
    const row = sel.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return { refused: "not_found" };
    }
    if (row.status !== "pending" || row.mission_status !== "waiting_approval") {
      await client.query("ROLLBACK");
      return { refused: "already_decided" };
    }
    const draftText = typeof row.draft_text === "string" ? row.draft_text : null;
    const check = checkOf(row);
    const approve = req.decision === "approve";
    if (approve) {
      const view = toApproval(row, draftText, check);
      if (!view.textMatches) {
        await client.query("ROLLBACK");
        return { refused: "text_changed" };
      }
      if (!view.checkPassed) {
        await client.query("ROLLBACK");
        return { refused: "check_not_passed" };
      }
    }
    const upd = await client.query(
      `UPDATE approvals SET status = $2, decided_by = 'owner', decided_at = now(), note = $3
       WHERE id = $1 AND status = 'pending'
       RETURNING id, kind, summary, status, created_at, decided_at, decided_by, note, payload`,
      [id, approve ? "approved" : "rejected", req.note ?? null],
    );
    if (upd.rowCount !== 1) {
      await client.query("ROLLBACK");
      return { refused: "already_decided" };
    }
    const missionStatus = approve ? "done" : "cancelled";
    const mis = await client.query(
      `UPDATE missions SET status = $2, finished_at = COALESCE(finished_at, now())
       WHERE id = (SELECT mission_id FROM approvals WHERE id = $1) AND status = 'waiting_approval'`,
      [id, missionStatus],
    );
    if (mis.rowCount !== 1) {
      await client.query("ROLLBACK");
      return { refused: "already_decided" };
    }
    await client.query(
      `INSERT INTO events (mission_id, agent, type, summary, payload)
       SELECT mission_id, 'owner', 'approval_decided', $2, $3::jsonb FROM approvals WHERE id = $1`,
      [id, APPROVAL_DECIDED_SUMMARIES[req.decision], JSON.stringify({ approval_id: id, decision: req.decision })],
    );
    await client.query("COMMIT");
    return { ok: { approval: toApproval(upd.rows[0], draftText, check), missionStatus } };
  } catch (err) {
    releaseErr = await rollbackOrBreak(client, err);
    throw err;
  } finally {
    client.release(releaseErr);
  }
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
  let releaseErr: Error | undefined;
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
      [MISSION_TITLE_PREFIXES[req.startedFrom ?? "form"] + req.request, req.request, req.isDemo],
    );
    await client.query("COMMIT");
    const mission = await getMission(ins.rows[0].id);
    return { mission: mission as Mission };
  } catch (err) {
    releaseErr = await rollbackOrBreak(client, err);
    throw err;
  } finally {
    client.release(releaseErr);
  }
}
