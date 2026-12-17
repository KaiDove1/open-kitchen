// Shapes for the live build-crew page (/crew, dev only).
// The build crew is the main Claude Code assistant plus the subagents in .claude/agents/.
// This is NOT cafe data: nothing here comes from Postgres or the events table.
// Types only, no values: the status module imports these with `import type`, so plain Node can run its tests.

// One line of .claude/crew-activity.jsonl, exactly as .claude/hooks/crew-log.mjs writes it.
// Produced by: the hook. Read by: web-data (lib/server/crew/), never by the browser.
// Fields can be null or "" (a SubagentStop often has agent ""), so readers must be tolerant.
export type CrewActivityLine = {
  time: string; // ISO 8601, UTC
  event: CrewEventName | string; // anything else is ignored
  agent: string | null; // crew member name; "" or null when the hook did not get it
  agentId: string | null; // links a SubagentStart to its SubagentStop; null on PreToolUse
  task: string | null; // short task text, only on PreToolUse (max 80 characters)
};

// PreToolUse = the main assistant asked to start a subagent (carries the task text).
// SubagentStart / SubagentStop = the subagent really started / finished (carry the agentId).
export type CrewEventName = "PreToolUse" | "SubagentStart" | "SubagentStop";

// What a crew member is doing, decided by the status rule in web-data's status module.
// working: started and not stopped yet. recent: finished within recentWindowMinutes. idle: everything else.
export type CrewStatus = "working" | "recent" | "idle";

// The model in the agent file's frontmatter. "inherit" = uses the main session's model; "unknown" = missing or other.
export type CrewModel = "opus" | "sonnet" | "haiku" | "inherit" | "unknown";

// Lanes of the map, as in .claude/agents/agent-visualizer.md "What the map shows".
// main = the main assistant. other = an agent seen in the log with no file in .claude/agents/ (for example a built-in one).
export type CrewGroup = "main" | "plan" | "web" | "check" | "record" | "other";

// One run of a subagent: from start (or request) to stop.
// Produced by: web-data's status rule. Read by: web-ui (the "recent runs" list).
export type CrewRun = {
  agent: string;
  agentId: string | null; // null while only the PreToolUse request has been seen
  task: string | null;
  startedAt: string; // ISO; the PreToolUse or SubagentStart time
  endedAt: string | null; // null = still open
  stale: boolean; // open for longer than the stale limit with no stop: counted as ended, not working
};

// The status rule's answer for one agent name.
// Produced by: web-data's pure status function. Read by: web-data (merged into CrewMember).
export type CrewActivity = {
  status: CrewStatus;
  currentTask: string | null; // task of the open run, when working
  lastTask: string | null; // task of the most recent run, open or closed
  lastStartedAt: string | null;
  lastEndedAt: string | null;
  runCount: number; // runs seen in the part of the log that was read
};

// One node on the map.
// Produced by: web-data (frontmatter of .claude/agents/<name>.md + CrewActivity). Read by: web-ui.
export type CrewMember = CrewActivity & {
  name: string; // frontmatter name, or "main" for the main assistant
  description: string; // frontmatter description ("" for main and for "other")
  tools: string[]; // frontmatter tools, split on commas, trimmed
  canWrite: boolean; // tools include Write or Edit
  model: CrewModel;
  group: CrewGroup;
  order: number; // position inside its lane, 0 first (web lane: web-architect 0 ... web-qa last)
  hasFile: boolean; // false for main and for "other" agents
};

// One arrow on the map. Static: it describes the crew's rules, not live activity.
// Produced by: web-data (from docs/WEB.md and agent-visualizer.md). Read by: web-ui.
export type CrewEdge = {
  from: string; // CrewMember.name
  to: string; // CrewMember.name
  label: string; // what goes across, in plain words, for example "contracts + plan"
  kind: "handoff" | "starts" | "request";
};

// The whole response of GET /api/crew. The /crew page polls it about every 2 seconds.
// Produced by: web-data (web/app/api/crew/route.ts). Read by: web-ui (web/app/crew/).
export type CrewSnapshot = {
  generatedAt: string; // ISO, server time of this snapshot
  members: CrewMember[]; // main first, then by group and order
  edges: CrewEdge[];
  recentRuns: CrewRun[]; // newest first, at most 20
  logFound: boolean; // false when .claude/crew-activity.jsonl does not exist yet: everyone is idle
  recentWindowMinutes: number; // how long "recent" lasts, so the page can say it
};
