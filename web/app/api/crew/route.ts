import { connection } from "next/server";
import { crewSnapshot } from "@/lib/server/crew/snapshot";
import { guard } from "../ops/guard";

export async function GET(req: Request) {
  const blocked = guard(req, false);
  if (blocked) return blocked;
  await connection();
  const snapshot = await crewSnapshot();
  return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
}
