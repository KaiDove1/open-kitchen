"use client";

import { useRef, type CSSProperties } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";
import type { CharacterState } from "@/lib/cafe/characterState";
import { HOTSPOTS } from "./hotspots";
import type { AgentRegistry } from "./LineAgents";

export const FIXED_LABELS = ["manager", "scout_2", "analyst", "drafter", "checker"] as const;
const HOVER_ID = "hover";
const HEAD_HEIGHT = 1.75;
const STICK = 22;

const pretty = (role: string) => {
  const spaced = role.replace("_", " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const stateWord = (state: CharacterState) => {
  if (state === "away") return "out";
  if (state === "back_with_results") return "back with results";
  return state;
};

export function labelText(mode: LineMode, role: string, node: number, state: CharacterState): string {
  if (mode === "night") {
    const base = `node ${String(node).padStart(2, "0")} · ${role.replace("_", " ")}`;
    return state === "idle" ? base : `${base} · ${stateWord(state)}`;
  }
  return `${pretty(role)} · ${stateWord(state)}`;
}

export function LabelProjector({ mode, hovered, registry }: { mode: LineMode; hovered: string | null; registry: AgentRegistry }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const cache = useRef<Record<string, { root: HTMLElement; text: HTMLElement; last: string }>>({});
  const v = useRef(new THREE.Vector3());

  useFrame(() => {
    const ids = [...FIXED_LABELS, HOVER_ID];
    for (const id of ids) {
      let entry = cache.current[id];
      if (!entry || !entry.root.isConnected) {
        const root = document.querySelector<HTMLElement>(`[data-line-label="${id}"]`);
        const text = root?.querySelector<HTMLElement>("[data-line-text]");
        if (!root || !text) continue;
        entry = { root, text, last: "" };
        cache.current[id] = entry;
      }
      let anchor: THREE.Vector3 | null = null;
      let content = "";
      if (id === HOVER_ID) {
        if (hovered?.startsWith("agent:")) {
          const live = registry.current[hovered.slice(6)];
          if (live?.object) {
            anchor = live.object.getWorldPosition(v.current).add(new THREE.Vector3(0, HEAD_HEIGHT, 0));
            content = labelText(mode, live.role, live.node, live.state);
          }
        } else if (hovered) {
          const h = HOTSPOTS.find((x) => x.id === hovered);
          if (h) {
            anchor = v.current.set(h.centre[0], h.centre[1] + h.size[1] / 2, h.centre[2]);
            content = mode === "night" ? h.name.toLowerCase() : h.name;
          }
        }
      } else {
        const live = registry.current[id];
        if (live?.object && hovered !== `agent:${id}`) {
          anchor = live.object.getWorldPosition(v.current).add(new THREE.Vector3(0, HEAD_HEIGHT, 0));
          content = labelText(mode, live.role, live.node, live.state);
        }
      }
      if (!anchor) {
        entry.root.style.display = "none";
        continue;
      }
      anchor.project(camera);
      const x = (anchor.x * 0.5 + 0.5) * size.width;
      const y = (-anchor.y * 0.5 + 0.5) * size.height;
      entry.root.style.display = "block";
      entry.root.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (entry.last !== content) {
        entry.text.textContent = content;
        entry.last = content;
      }
    }
  });
  return null;
}

export function LabelLayer({ mode }: { mode: LineMode }) {
  const s = mode === "day" ? LINE_STYLE.day : LINE_STYLE.night;
  const text: CSSProperties = {
    position: "absolute", left: 0, top: -STICK - 20, padding: "2px 6px", whiteSpace: "nowrap",
    fontFamily: s.fontFamily, fontSize: s.fontSize, color: s.labelColour, background: s.labelBackground,
    borderBottom: `1px solid ${s.leaderColour}`, letterSpacing: mode === "night" ? "0.06em" : "0.01em",
  };
  const stick: CSSProperties = { position: "absolute", left: 0, top: -STICK, width: 1, height: STICK, background: s.leaderColour };
  const dot: CSSProperties = {
    position: "absolute", left: -3, top: -3, width: 6, height: 6, borderRadius: "50%",
    border: `1px solid ${s.leaderColour}`, background: mode === "night" ? "#07080b" : "#f6f5f2",
  };
  const ids = [...FIXED_LABELS, HOVER_ID];
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }} aria-hidden>
      {ids.map((id) => (
        <div key={id} data-line-label={id} style={{ position: "absolute", left: 0, top: 0, display: "none", willChange: "transform" }}>
          <span style={dot} />
          <span style={stick} />
          <span data-line-text style={text} />
        </div>
      ))}
    </div>
  );
}
