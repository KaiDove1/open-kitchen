"use client";
// The crew map as plain SVG. Lanes are columns, main sits above them.
import type { CrewGroup, CrewMember, CrewSnapshot } from "@/lib/contracts/crew";
import { groupTint, palette, statusColor } from "@/lib/theme";
import { NODE_H, edgePoint, layoutCrew } from "./crewLayout";
import styles from "./crew.module.css";

const LANE_TITLE: Record<CrewGroup, string> = {
  main: "main",
  plan: "plan",
  web: "web crew",
  check: "check",
  record: "record",
  other: "other",
};

export default function CrewGraph({ snapshot }: { snapshot: CrewSnapshot }) {
  const { members, edges } = snapshot;
  const L = layoutCrew(members);
  const drawn = edges.filter((e) => L.pos[e.from] && L.pos[e.to]);

  return (
    <div className={styles.graphCard} role="group" aria-label="Crew map, scrolls sideways" tabIndex={0}>
      <svg
        viewBox={`0 0 ${L.width} ${L.height}`}
        className={styles.graph}
        role="img"
        aria-label="Map of the build crew: lanes, who is working, and who hands work to whom. The table below has the same facts."
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={palette.muted} />
          </marker>
        </defs>

        {L.lanes.map((l) => (
          <g key={l.group}>
            <rect x={l.x} y={l.y} width={l.w} height={l.h} rx={8} fill={groupTint[l.group]} />
            <text x={l.x + 12} y={l.y + 19} fontSize={12} fontWeight={700} fill={palette.ink}>
              {LANE_TITLE[l.group]}
            </text>
          </g>
        ))}

        {drawn.map((e, i) => {
          const a = L.pos[e.from];
          const b = L.pos[e.to];
          const p1 = edgePoint(a, b.x + b.w / 2, b.y + b.h / 2);
          const p2 = edgePoint(b, a.x + a.w / 2, a.y + a.h / 2);
          const faint = e.kind !== "handoff";
          const showLabel = e.kind !== "request";
          return (
            <g key={i} opacity={faint ? 0.3 : 1}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={palette.muted}
                strokeWidth={faint ? 1 : 2}
                strokeDasharray={e.kind === "request" ? "4 4" : undefined}
                markerEnd="url(#arrow)"
              />
              {showLabel && (
                <text
                  x={(p1.x + p2.x) / 2}
                  y={(p1.y + p2.y) / 2 - 4}
                  fontSize={10}
                  textAnchor="middle"
                  fill={palette.ink}
                  stroke={palette.paper}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {e.label}
                </text>
              )}
            </g>
          );
        })}

        {members.map((m) => (
          <Node key={m.name} m={m} box={L.pos[m.name]} />
        ))}
      </svg>
      <p className={styles.legend}>
        Solid arrows: hand-offs. Faint arrows: the main assistant starts a crew member. Dashed faint arrows: a
        &quot;Request for &lt;owner&gt;&quot; line (not labelled, one per web-crew member).
      </p>
    </div>
  );
}

function Node({ m, box }: { m: CrewMember; box?: { x: number; y: number; w: number; h: number } }) {
  if (!box) return null;
  const color = statusColor[m.status];
  return (
    <g>
      <title>{m.description || m.name}</title>
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={NODE_H}
        rx={8}
        fill={palette.paper}
        stroke={color}
        strokeWidth={m.status === "working" ? 3 : 2}
        className={m.status === "working" ? styles.pulse : undefined}
      />
      <text x={box.x + 10} y={box.y + 22} fontSize={13} fontWeight={700} fill={palette.ink}>
        {m.name}
      </text>
      <text x={box.x + 10} y={box.y + 42} fontSize={11} fill={palette.ink}>
        <tspan fill={color} fontSize={14}>
          {"\u25CF"}
        </tspan>{" "}
        {m.status}
      </text>
      <text x={box.x + box.w - 10} y={box.y + 42} fontSize={11} textAnchor="end" fill={palette.muted}>
        {m.model === "unknown" ? "model ?" : m.model}
      </text>
      {m.status === "working" && m.currentTask && (
        <text x={box.x + 10} y={box.y + 57} fontSize={9} fill={palette.muted}>
          {m.currentTask.length > 30 ? m.currentTask.slice(0, 29) + "\u2026" : m.currentTask}
        </text>
      )}
    </g>
  );
}
