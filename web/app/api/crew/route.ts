// GET /api/crew -> CrewSnapshot. Dev only: 404 in production, checked before anything is read.
import { connection } from "next/server";
import { crewSnapshot } from "@/lib/server/crew/snapshot";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }
  await connection();
  const snapshot = await crewSnapshot();
  return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
}
