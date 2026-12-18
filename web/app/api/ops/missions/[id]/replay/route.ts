// GET /api/ops/missions/[id]/replay -> ReplayBundle (events without payloads, city-level pins). Dev only (see guard.ts).
import { connection } from "next/server";
import { replayFor } from "@/lib/server/ops/queries";
import { errorResponse, guard } from "../../../guard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const blocked = guard(req, false);
  if (blocked) return blocked;
  await connection();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(404, "not_found", "No such mission.");
  const bundle = await replayFor(id);
  if (!bundle) return errorResponse(404, "not_found", "No such mission.");
  return Response.json(bundle, { headers: { "Cache-Control": "no-store" } });
}
