// Shared checks for the ops API. Dev only: it shows real missions, so it must never answer in production.
import type { OpsErrorCode, OpsErrorResponse } from "../../../lib/contracts/ops.ts";

const HOSTS = new Set(["127.0.0.1:3000", "localhost:3000"]);

export function errorResponse(status: number, error: OpsErrorCode, message: string): Response {
  const body: OpsErrorResponse = { error, message };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Returns a Response to send back, or null when the request may go on.
export function guard(req: Request, isPost: boolean): Response | null {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const host = req.headers.get("host") ?? "";
  if (!HOSTS.has(host)) return errorResponse(403, "forbidden", "Wrong host.");
  if (isPost) {
    const origin = req.headers.get("origin");
    let originHost = "";
    try {
      originHost = origin ? new URL(origin).host : "";
    } catch {
      originHost = "";
    }
    if (!origin || originHost !== host) return errorResponse(403, "forbidden", "Wrong origin.");
    const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (type !== "application/json") return errorResponse(403, "forbidden", "Content-Type must be application/json.");
  }
  return null;
}
