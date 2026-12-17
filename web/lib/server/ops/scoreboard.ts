import "server-only";
import type { ScoreboardView } from "../../contracts/scoreboard.ts";
import { getPool } from "./db.ts";
import { toScoreboard } from "./scoreboard-rows.ts";

// Every query joins missions and keeps is_demo = false: demo runs never count. Read-only. No payload columns.
export async function scoreboard(): Promise<ScoreboardView> {
  // One connection, one snapshot: the six queries run in turn inside a read-only REPEATABLE READ transaction.
  const client = await getPool().connect();
  let releaseErr: Error | undefined;
  let tasks, costs, checks, approvals, missions, mcost;
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    tasks = await client.query(
      `SELECT t.agent, COUNT(*) FILTER (WHERE t.status = 'done') AS done,
         COUNT(*) FILTER (WHERE t.status IN ('done','failed','cancelled')) AS finished,
         COUNT(DISTINCT t.mission_id) AS missions
       FROM tasks t JOIN missions m ON m.id = t.mission_id WHERE m.is_demo = false GROUP BY t.agent`,
    );
    costs = await client.query(
      `SELECT e.agent, COALESCE(SUM(e.cost_usd), 0) AS cost
       FROM events e JOIN missions m ON m.id = e.mission_id WHERE m.is_demo = false GROUP BY e.agent`,
    );
    checks = await client.query(
      `SELECT COALESCE(f.data->>'verdict', 'needs_human') AS verdict, COUNT(*) AS n
       FROM findings f JOIN missions m ON m.id = f.mission_id
       WHERE m.is_demo = false AND f.kind = 'check_result' GROUP BY 1`,
    );
    approvals = await client.query(
      `SELECT a.status, COUNT(*) AS n FROM approvals a JOIN missions m ON m.id = a.mission_id
       WHERE m.is_demo = false GROUP BY a.status`,
    );
    missions = await client.query(
      `SELECT m.status, COUNT(*) AS n, MIN(m.created_at) AS since FROM missions m WHERE m.is_demo = false GROUP BY m.status`,
    );
    mcost = await client.query(
      `SELECT COALESCE(SUM(e.cost_usd), 0) AS cost FROM events e JOIN missions m ON m.id = e.mission_id WHERE m.is_demo = false`,
    );
    await client.query("COMMIT");
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      releaseErr = err instanceof Error ? err : new Error("connection broken");
    }
    throw err;
  } finally {
    client.release(releaseErr);
  }
  let since: Date | null = null;
  for (const r of missions.rows) {
    const d = r.since as Date;
    if (!since || d < since) since = d;
  }
  return toScoreboard(
    {
      taskRows: tasks.rows,
      costRows: costs.rows,
      checkRows: checks.rows,
      approvalRows: approvals.rows,
      missionRows: missions.rows,
      missionCost: mcost.rows[0]?.cost,
      since,
    },
    new Date(),
  );
}
