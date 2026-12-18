// POST /api/ops/approvals/[id] -> ApprovalDecisionResponse. Dev only (see ../../guard.ts).
// The only write besides queueing a mission. Approving sends nothing (D-038).
import { connection } from "next/server";
import { APPROVAL_ERROR_MESSAGES } from "@/lib/contracts/ops";
import { decideApproval } from "@/lib/server/ops/queries";
import { checkApprovalDecision, isErrorResponse } from "@/lib/server/ops/rows";
import { errorResponse, guard } from "../../guard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  await connection();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(404, "not_found", "No such approval.");
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return errorResponse(400, "invalid", "The body is not valid JSON.");
  }
  const checked = checkApprovalDecision(json);
  if (isErrorResponse(checked)) return errorResponse(400, checked.error, checked.message);
  const result = await decideApproval(id, checked);
  if ("refused" in result) {
    if (result.refused === "not_found") return errorResponse(404, "not_found", "No such approval.");
    if (result.refused === "already_decided") {
      return errorResponse(409, "already_decided", "This approval was already decided, or the mission is no longer waiting.");
    }
    return errorResponse(409, result.refused, APPROVAL_ERROR_MESSAGES[result.refused]);
  }
  return Response.json(result.ok, { headers: { "Cache-Control": "no-store" } });
}
