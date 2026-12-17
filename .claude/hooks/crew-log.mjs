// Logs build-crew activity for the live /crew page.
// Claude Code runs this hook when a subagent starts or stops and passes the event as JSON on stdin.
// It appends one line to .claude/crew-activity.jsonl (gitignored). It never blocks anything.
import { appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const LOG = join(dirname(fileURLToPath(import.meta.url)), "..", "crew-activity.jsonl");

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  try {
    const e = JSON.parse(raw || "{}");
    const input = e.tool_input ?? {};
    const line = {
      time: new Date().toISOString(),
      event: e.hook_event_name ?? "unknown", // SubagentStart, SubagentStop or PreToolUse
      agent: e.agent_type ?? input.subagent_type ?? null, // which crew member
      agentId: e.agent_id ?? null, // links a start to its stop
      task: typeof input.description === "string" ? input.description.slice(0, 80) : null,
    };
    appendFileSync(LOG, JSON.stringify(line) + "\n");
  } catch {
    // A logging hook must never break the session.
  }
});
