// Lanes, order and arrows of the crew map. Static: from docs/WEB.md and agent-visualizer.md.
import type { CrewEdge, CrewGroup } from "../../contracts/crew.ts";

export const LANES: Record<Exclude<CrewGroup, "main" | "other">, string[]> = {
  plan: ["design-critic", "platform-architect", "agent-director"],
  web: ["web-architect", "web-data", "web-ui", "cafe-3d", "cafe-builder", "web-qa"],
  check: ["test-runner", "reviewer", "privacy-check", "deleter"],
  record: ["tech-tutor", "agent-visualizer", "documenter", "version-keeper"],
};

export const GROUP_ORDER: CrewGroup[] = ["main", "plan", "web", "check", "record", "other"];

export function placeOf(name: string): { group: CrewGroup; order: number } {
  if (name === "main") return { group: "main", order: 0 };
  for (const [group, names] of Object.entries(LANES)) {
    const i = names.indexOf(name);
    if (i >= 0) return { group: group as CrewGroup, order: i };
  }
  return { group: "other", order: 0 };
}

const handoffs: [string, string, string][] = [
  ["web-architect", "web-data", "contracts + plan"],
  ["web-data", "web-ui", "working API"],
  ["web-data", "cafe-3d", "working API"],
  ["web-ui", "web-qa", "pages"],
  ["cafe-3d", "cafe-builder", "style + effects"],
  ["cafe-builder", "web-qa", "room"],
  ["cafe-3d", "web-qa", "pages"],
  ["web-qa", "test-runner", "report"],
  ["test-runner", "reviewer", "failures fixed"],
  ["test-runner", "privacy-check", "failures fixed"],
];

export function buildEdges(): CrewEdge[] {
  const all = Object.values(LANES).flat();
  const edges: CrewEdge[] = all.map((to) => ({ from: "main", to, label: "starts", kind: "starts" }));
  for (const [from, to, label] of handoffs) edges.push({ from, to, label, kind: "handoff" });
  for (const from of LANES.web) edges.push({ from, to: "main", label: "Request for <owner>", kind: "request" });
  return edges;
}
