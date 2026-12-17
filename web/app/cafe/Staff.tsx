"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BlueprintProvider, disposeArea, Figure, makeArea } from "@/app/styles/CornerScene";
import { DESKS, MANAGER, type AgentRole, type Vec3 } from "@/lib/cafe/layout";
import { isAgentBlueprint, type Cut } from "@/lib/cafe/blueprint";
import type { CharacterState } from "@/lib/cafe/characterState";

// Every agent in the room, at its seat. The states come from outside (later from the events-to-state module);
// anyone not listed is idle. For now only "idle" and "working" are drawn; walking out ("away") comes later.

export type StaffStates = Partial<Record<AgentRole, CharacterState>>;

const SEATS: { role: AgentRole; at: Vec3 }[] = [
  ...DESKS.map((d) => ({ role: d.role as AgentRole, at: d.seat })),
  { role: "manager", at: MANAGER.stand },
];

// The seat of the first busy agent: where the speech bubble goes.
export function activeSeat(states: StaffStates): Vec3 | null {
  const busy = SEATS.find((s) => states[s.role] === "working" || states[s.role] === "away");
  return busy ? busy.at : null;
}

// A figure that keeps its own blueprint look while busy. It gets its own copies of the two materials.
// (Cut: the blueprint plane keeps everything, the pixel plane keeps nothing.)
export const ALL_BLUEPRINT: Cut = { pixel: { n: [0, 1, 0], c: -1e6 }, blueprint: { n: [0, 1, 0], c: 1e6 }, pixelVisible: false, line: [0, 0, 0] };

function BusyFigure({ base }: { base: { faces: THREE.Material; edges: THREE.LineBasicMaterial } }) {
  const area = useMemo(() => makeArea(base, ALL_BLUEPRINT), [base]);
  useEffect(() => () => disposeArea(area), [area]);
  return (
    <BlueprintProvider area={area}>
      <Figure />
    </BlueprintProvider>
  );
}

export function Staff({ states, base, bubbleRef }: {
  states: StaffStates;
  base: { faces: THREE.Material; edges: THREE.LineBasicMaterial };
  bubbleRef: RefObject<HTMLDivElement | null>;
}) {
  const busy = useRef(new THREE.Vector3());
  // Put the speech bubble (plain HTML over the canvas, so text stays sharp) above the busy agent's head.
  useFrame(({ camera, size }) => {
    const el = bubbleRef.current;
    const seat = activeSeat(states);
    if (!el) return;
    if (!seat) { el.style.opacity = "0"; return; }
    busy.current.set(seat[0], 1.55, seat[2]).project(camera);
    const x = ((busy.current.x + 1) / 2) * size.width;
    const y = ((1 - busy.current.y) / 2) * size.height;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    el.style.opacity = "1";
  });
  return (
    <group>
      {SEATS.map(({ role, at }) => {
        const state = states[role] ?? "idle";
        return (
          <group key={role} position={at}>
            {isAgentBlueprint(state, true) ? <BusyFigure base={base} /> : <Figure />}
          </group>
        );
      })}
    </group>
  );
}
