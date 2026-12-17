// The status rule for the build crew. Pure: no files, no clock (now is passed in).
// Only `import type` here, so plain Node can run it in a test.
import type { CrewActivity, CrewActivityLine, CrewRun } from "../../contracts/crew.ts";

export type CrewActivityOptions = {
  recentWindowMinutes?: number; // how long "recent" lasts (default 60)
  staleAfterMinutes?: number; // an open run older than this is stale (default 120)
  pendingMinutes?: number; // a request with no start yet still counts as working this long (default 2)
};

const MIN = 60_000;

// Working copy of a run, with times as milliseconds.
type Run = {
  agent: string;
  agentId: string | null;
  task: string | null;
  start: number;
  end: number | null;
};

function name(v: string | null | undefined): string | null {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

export function crewActivity(
  lines: CrewActivityLine[],
  now: Date,
  opts: CrewActivityOptions = {},
): { byAgent: Map<string, CrewActivity>; runs: CrewRun[] } {
  const recentMs = (opts.recentWindowMinutes ?? 60) * MIN;
  const staleMs = (opts.staleAfterMinutes ?? 120) * MIN;
  const pendingMs = (opts.pendingMinutes ?? 2) * MIN;
  const nowMs = now.getTime();

  // Keep lines with a known event and a good time, oldest first (stable for equal times).
  const events = lines
    .map((l, i) => ({ l, i, t: Date.parse(l?.time) }))
    .filter((e) => !Number.isNaN(e.t) && ["PreToolUse", "SubagentStart", "SubagentStop"].includes(e.l.event))
    .sort((a, b) => a.t - b.t || a.i - b.i);

  const runs: Run[] = [];
  for (const { l, t } of events) {
    const agent = name(l.agent);
    const agentId = name(l.agentId);
    if (l.event === "PreToolUse") {
      if (!agent) continue;
      runs.push({ agent, agentId: null, task: l.task ?? null, start: t, end: null });
    } else if (l.event === "SubagentStart") {
      if (!agent) continue;
      const pending = runs.find(
        (r) => r.agent === agent && r.agentId === null && r.end === null && t - r.start <= pendingMs,
      );
      if (pending) pending.agentId = agentId;
      else runs.push({ agent, agentId, task: l.task ?? null, start: t, end: null });
    } else {
      // SubagentStop: same agentId first, else oldest open run of that name, else ignore.
      let run = agentId ? runs.find((r) => r.agentId === agentId && r.end === null) : undefined;
      if (!run && agent) run = runs.find((r) => r.agent === agent && r.end === null);
      if (run) run.end = t;
    }
  }

  // Decide stale / working per run.
  const decided = runs.map((r) => {
    const age = nowMs - r.start;
    const open = r.end === null;
    const stale = open && (r.agentId ? age > staleMs : age > pendingMs);
    const working = open && !stale;
    // A stale run counts as ended at its start.
    const endedAt = r.end ?? (stale ? r.start : null);
    return { r, stale, working, endedAt };
  });

  const byAgent = new Map<string, CrewActivity>();
  const names = new Set(runs.map((r) => r.agent));
  for (const agent of names) {
    const mine = decided.filter((d) => d.r.agent === agent);
    const latest = mine.reduce((a, b) => (b.r.start >= a.r.start ? b : a));
    const active = mine.filter((d) => d.working);
    const currentRun = active.length ? active.reduce((a, b) => (b.r.start >= a.r.start ? b : a)) : null;
    const ended = mine.filter((d) => d.endedAt !== null);
    const lastEnd = ended.length ? Math.max(...ended.map((d) => d.endedAt as number)) : null;
    const status = currentRun ? "working" : lastEnd !== null && nowMs - lastEnd <= recentMs ? "recent" : "idle";
    byAgent.set(agent, {
      status,
      currentTask: currentRun ? currentRun.r.task : null,
      lastTask: latest.r.task,
      lastStartedAt: new Date(latest.r.start).toISOString(),
      lastEndedAt: lastEnd !== null ? new Date(lastEnd).toISOString() : null,
      runCount: mine.length,
    });
  }

  return {
    byAgent,
    runs: decided.map(({ r, stale }) => ({
      agent: r.agent,
      agentId: r.agentId,
      task: r.task,
      startedAt: new Date(r.start).toISOString(),
      endedAt: r.end !== null ? new Date(r.end).toISOString() : null,
      stale,
    })),
  };
}
