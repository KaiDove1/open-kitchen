// Reads .claude/agents/*.md frontmatter. Fixed folder, nothing from the request.
import { promises as fs } from "node:fs";
import path from "node:path";
import type { CrewModel } from "../../contracts/crew.ts";

export type AgentFile = {
  name: string;
  description: string;
  tools: string[];
  canWrite: boolean;
  model: CrewModel;
};

// Repo root: web/ is the working directory, so one level up.
export const repoRoot = () => path.resolve(process.cwd(), "..");

// Small parser: `key: value` lines between the first two `---` lines. Split on the first ": ".
export function parseFrontmatter(text: string): Record<string, string> {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return {};
  const out: Record<string, string> = {};
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") break;
    const at = lines[i].indexOf(": ");
    if (at > 0) out[lines[i].slice(0, at).trim()] = lines[i].slice(at + 2).trim();
  }
  return out;
}

function toModel(v: string | undefined): CrewModel {
  const m = (v ?? "").toLowerCase();
  return m === "opus" || m === "sonnet" || m === "haiku" || m === "inherit" ? m : "unknown";
}

export async function readAgentFiles(): Promise<AgentFile[]> {
  const dir = path.join(repoRoot(), ".claude", "agents");
  let files: string[];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".md"));
  } catch {
    return [];
  }
  const out: AgentFile[] = [];
  for (const f of files.sort()) {
    try {
      const fm = parseFrontmatter(await fs.readFile(path.join(dir, f), "utf8"));
      const tools = (fm.tools ?? "").split(",").map((t) => t.trim()).filter(Boolean);
      out.push({
        name: fm.name || f.replace(/\.md$/, ""),
        description: fm.description ?? "",
        tools,
        canWrite: tools.includes("Write") || tools.includes("Edit"),
        model: toModel(fm.model),
      });
    } catch {
      // unreadable file: skip it
    }
  }
  return out;
}
