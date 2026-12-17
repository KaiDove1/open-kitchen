// Puts the crew snapshot together: agent files + activity log + status rule.
import { promises as fs } from "node:fs";
import path from "node:path";
import type { CrewActivity, CrewActivityLine, CrewMember, CrewSnapshot } from "../../contracts/crew.ts";
import { readAgentFiles, repoRoot } from "./agents.ts";
import { GROUP_ORDER, buildEdges, placeOf } from "./layout.ts";
import { crewActivity } from "./status.ts";

const RECENT_WINDOW_MINUTES = 60;
const MAX_LINES = 1000;
const MAX_RUNS = 20;

async function readLog(): Promise<{ lines: CrewActivityLine[]; found: boolean }> {
  const file = path.join(repoRoot(), ".claude", "crew-activity.jsonl");
  let text: string;
  try {
    text = await fs.readFile(file, "utf8");
  } catch {
    return { lines: [], found: false };
  }
  const lines: CrewActivityLine[] = [];
  for (const raw of text.split(/\r?\n/).filter((l) => l.trim()).slice(-MAX_LINES)) {
    try {
      const v = JSON.parse(raw);
      if (v && typeof v === "object" && typeof v.time === "string") lines.push(v);
    } catch {
      // half-written or broken line: skip
    }
  }
  return { lines, found: true };
}

const NO_ACTIVITY: CrewActivity = {
  status: "idle",
  currentTask: null,
  lastTask: null,
  lastStartedAt: null,
  lastEndedAt: null,
  runCount: 0,
};

export async function crewSnapshot(now: Date = new Date()): Promise<CrewSnapshot> {
  const [files, log] = await Promise.all([readAgentFiles(), readLog()]);
  const { byAgent, runs } = crewActivity(log.lines, now, { recentWindowMinutes: RECENT_WINDOW_MINUTES });

  const members: CrewMember[] = files.map((f) => ({
    ...(byAgent.get(f.name) ?? NO_ACTIVITY),
    ...f,
    ...placeOf(f.name),
    hasFile: true,
  }));
  // Agents seen in the log with no file (for example built-in ones).
  const known = new Set(files.map((f) => f.name));
  for (const [name, act] of byAgent) {
    if (!known.has(name) && name !== "main") {
      members.push({ ...act, name, description: "", tools: [], canWrite: false, model: "unknown", group: "other", order: 0, hasFile: false });
    }
  }
  // main: working if anyone is working, else idle.
  const anyWorking = members.some((m) => m.status === "working");
  members.push({
    ...NO_ACTIVITY,
    status: anyWorking ? "working" : "idle",
    name: "main",
    description: "",
    tools: [],
    canWrite: false,
    model: "unknown",
    group: "main",
    order: 0,
    hasFile: false,
  });
  members.sort(
    (a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.order - b.order || a.name.localeCompare(b.name),
  );

  const recentRuns = [...runs]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, MAX_RUNS);

  return {
    generatedAt: now.toISOString(),
    members,
    edges: buildEdges(),
    recentRuns,
    logFound: log.found,
    recentWindowMinutes: RECENT_WINDOW_MINUTES,
  };
}
