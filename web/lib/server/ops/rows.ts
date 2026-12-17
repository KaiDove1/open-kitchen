// Pure row mapping and request checks for the ops API. No pg, no server-only: node --test imports this file.
import type {
  EventScoreView,
  Finding,
  FindingSource,
  Mission,
  MissionStatus,
  NewMissionRequest,
  OpsErrorResponse,
  OpsEvent,
  OpsEventType,
} from "../../contracts/ops.ts";
import { OPS_LIMITS } from "../../contracts/ops.ts";

type Row = Record<string, unknown>;

function iso(v: unknown): string {
  return v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString();
}
function isoOrNull(v: unknown): string | null {
  return v === null || v === undefined ? null : iso(v);
}
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}
function obj(v: unknown): Row {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};
}

// Only http: and https: links are clickable. Everything else (javascript:, data:, junk) -> null.
export function safeHref(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

export function toMission(r: Row): Mission {
  return {
    id: String(r.id),
    title: String(r.title),
    prompt: String(r.prompt),
    status: r.status as MissionStatus,
    isDemo: r.is_demo === true,
    createdAt: iso(r.created_at),
    startedAt: isoOrNull(r.started_at),
    finishedAt: isoOrNull(r.finished_at),
    costUsd: num(r.cost_usd),
    leadCount: num(r.lead_count),
  };
}

export function toOpsEvent(r: Row): OpsEvent {
  return {
    id: String(r.id),
    agent: String(r.agent),
    type: r.type as OpsEventType,
    summary: String(r.summary),
    costUsd: num(r.cost_usd),
    createdAt: iso(r.created_at),
  };
}

function toSources(v: unknown): FindingSource[] {
  if (!Array.isArray(v)) return [];
  const out: FindingSource[] = [];
  for (const item of v) {
    const o = obj(item);
    const url = str(o.url);
    if (url === null) continue;
    out.push({ url, quote: str(o.quote) ?? "", href: safeHref(url) });
  }
  return out;
}

export function toFinding(r: Row): Finding {
  const d = obj(r.data);
  const applicationUrl = str(d.application_url);
  return {
    id: String(r.id),
    kind: String(r.kind),
    title: String(r.title),
    score: numOrNull(r.score),
    city: str(d.city),
    startDate: str(d.start_date),
    eventType: str(d.event_type),
    applicationUrl,
    applicationHref: safeHref(applicationUrl),
    quotesCheckedOnPage: typeof d.quotes_checked_on_page === "boolean" ? d.quotes_checked_on_page : null,
    sources: toSources(r.sources),
  };
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function toEventScore(r: Row): EventScoreView {
  const d = obj(r.data);
  const band = d.predicted_profit_band;
  return {
    id: String(r.id),
    leadId: str(d.lead_id),
    title: String(r.title ?? ""),
    score: numOrNull(r.score) ?? (typeof d.score === "number" && Number.isFinite(d.score) ? d.score : null),
    band: band === "low" || band === "mid" || band === "high" ? band : null,
    reasons: strList(d.reasons),
    risks: strList(d.risks),
  };
}

function bad(error: OpsErrorResponse["error"], message: string): OpsErrorResponse {
  return { error, message };
}

export function isErrorResponse(v: NewMissionRequest | OpsErrorResponse): v is OpsErrorResponse {
  return "error" in v;
}

export function checkNewMission(body: unknown): NewMissionRequest | OpsErrorResponse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return bad("invalid", "The request body must be a JSON object.");
  }
  const b = body as Row;
  const extra = Object.keys(b).filter((k) => k !== "request" && k !== "isDemo" && k !== "confirmSpend");
  if (extra.length > 0) return bad("invalid", "Unknown fields in the request.");
  if (typeof b.request !== "string") return bad("invalid", "request must be text.");
  if (typeof b.isDemo !== "boolean" || typeof b.confirmSpend !== "boolean") {
    return bad("invalid", "isDemo and confirmSpend must be true or false.");
  }
  const request = b.request.trim();
  if (request.length < OPS_LIMITS.requestMinChars || request.length > OPS_LIMITS.requestMaxChars) {
    return bad("invalid", `The request must be ${OPS_LIMITS.requestMinChars} to ${OPS_LIMITS.requestMaxChars} characters.`);
  }
  if (!b.isDemo && !b.confirmSpend) {
    return bad("confirm_needed", `Tick "${OPS_LIMITS.confirmSpendLabel}" to start a real run.`);
  }
  return { request, isDemo: b.isDemo, confirmSpend: b.confirmSpend };
}
