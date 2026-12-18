// GET /api/ops/missions/[id]?after=<digits> -> MissionDetailResponse. Dev only (see guard.ts).
import { connection } from "next/server";
import type { MissionDetailResponse } from "@/lib/contracts/ops";
import {
  agentTasksFor,
  checkAndApprovalFor,
  eventsAfter,
  forecastAndDraftFor,
  findingsFor,
  getMission,
  menuAndPlanFor,
  mergeFor,
  scoresFor,
  scoutsFor,
} from "@/lib/server/ops/queries";
import { errorResponse, guard } from "../../guard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const blocked = guard(req, false);
  if (blocked) return blocked;
  await connection();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(404, "not_found", "No such mission.");
  const afterParam = new URL(req.url).searchParams.get("after");
  if (afterParam !== null && !/^\d{1,18}$/.test(afterParam)) {
    return errorResponse(400, "invalid", "after must be an event id (digits).");
  }
  const mission = await getMission(id);
  if (!mission) return errorResponse(404, "not_found", "No such mission.");
  const [events, findings, scores, scouts, merge, agentTasks, menuAndPlan, forecastAndDraft, checkAndApproval] = await Promise.all([
    eventsAfter(id, afterParam ?? "0"),
    findingsFor(id),
    scoresFor(id),
    scoutsFor(id),
    mergeFor(id),
    agentTasksFor(id),
    menuAndPlanFor(id),
    forecastAndDraftFor(id),
    checkAndApprovalFor(id),
  ]);
  const body: MissionDetailResponse = {
    mission,
    events,
    findings,
    scores,
    scouts,
    merge,
    agentTasks,
    menuItems: menuAndPlan.menuItems,
    pricePlan: menuAndPlan.pricePlan,
    forecast: forecastAndDraft.forecast,
    draft: forecastAndDraft.draft,
    check: checkAndApproval.check,
    approval: checkAndApproval.approval,
    serverTime: new Date().toISOString(),
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
