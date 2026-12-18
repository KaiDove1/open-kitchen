// GET /api/ops/scoreboard -> ScoreboardView. Dev only (see ../guard.ts): it counts real missions.
import { connection } from "next/server";
import { scoreboard } from "@/lib/server/ops/scoreboard";
import { guard } from "../guard";

export async function GET(req: Request) {
  const blocked = guard(req, false);
  if (blocked) return blocked;
  await connection();
  return Response.json(await scoreboard(), { headers: { "Cache-Control": "no-store" } });
}
