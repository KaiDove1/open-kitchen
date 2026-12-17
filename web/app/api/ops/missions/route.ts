// GET /api/ops/missions -> MissionListResponse. POST -> 201 NewMissionResponse. Dev only (see guard.ts).
import { connection } from "next/server";
import type { MissionListResponse, NewMissionResponse } from "@/lib/contracts/ops";
import { checkNewMission, isErrorResponse } from "@/lib/server/ops/rows";
import { insertQueuedMission, isBusy, listMissions, spendBudget } from "@/lib/server/ops/queries";
import { errorResponse, guard } from "../guard";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const blocked = guard(req, false);
  if (blocked) return blocked;
  await connection();
  const [missions, budget, busy] = await Promise.all([listMissions(), spendBudget(), isBusy()]);
  const body: MissionListResponse = { missions, budget, busy };
  return Response.json(body, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  await connection();
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return errorResponse(400, "invalid", "The body is not valid JSON.");
  }
  const checked = checkNewMission(json);
  if (isErrorResponse(checked)) return errorResponse(400, checked.error, checked.message);
  const result = await insertQueuedMission(checked);
  if ("refused" in result) {
    return result.refused === "busy"
      ? errorResponse(409, "busy", "A mission is already queued or running.")
      : errorResponse(409, "no_budget", "Not enough budget left for a real run.");
  }
  const body: NewMissionResponse = { mission: result.mission };
  return Response.json(body, { status: 201, headers: NO_STORE });
}
