"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { disposeArea, makeArea } from "@/app/styles/CornerScene";
import type { CafeRole } from "@/lib/contracts/cafe";
import type { CafeCharacterLook } from "@/lib/contracts/cafeLook";
import { CafeFigure } from "./CafeFigure";
import { DESKS, MANAGER, type AgentRole, type Vec3 } from "@/lib/cafe/layout";
import { isAgentBlueprint, type Cut } from "@/lib/cafe/blueprint";
import type { CharacterState } from "@/lib/cafe/characterState";
import { bubbleHangsBelow, bubbleKeepsWallMapClear } from "@/lib/cafe/placement";
import { hideBubbleNode, showBubbleNode } from "./bubbleNode";

// Every agent in the room, at its seat. The states come from outside (later from the events-to-state module);
// anyone not listed is idle. For now only "idle" and "working" are drawn; walking out ("away") comes later.

export type StaffStates = Partial<Record<AgentRole, CharacterState>>;

const SEATS: { role: AgentRole; at: Vec3 }[] = [
  ...DESKS.map((d) => ({ role: d.role as AgentRole, at: d.seat })),
  { role: "manager", at: MANAGER.stand },
];

function busySeat(states: StaffStates) {
  return SEATS.find((s) => states[s.role] === "working" || states[s.role] === "away");
}

export function activeSeat(states: StaffStates): Vec3 | null {
  return busySeat(states)?.at ?? null;
}

// A figure that keeps its own blueprint look while busy. It gets its own copies of the two materials.
// (Cut: the blueprint plane keeps everything, the pixel plane keeps nothing.)
export const ALL_BLUEPRINT: Cut = { pixel: { n: [0, 1, 0], c: -1e6 }, blueprint: { n: [0, 1, 0], c: 1e6 }, pixelVisible: false, line: [0, 0, 0] };

function BusyFigure({ base, look }: { base: { faces: THREE.Material; edges: THREE.LineBasicMaterial }; look: CafeCharacterLook }) {
  const area = useMemo(() => {
    const a = makeArea(base, ALL_BLUEPRINT);
    a.decorate = (mesh) => {
      const geometry = new THREE.EdgesGeometry(mesh.geometry, 20);
      const lines = new THREE.LineSegments(geometry, a.edgeMaterial);
      lines.renderOrder = 2;
      mesh.add(lines);
      return () => {
        mesh.remove(lines);
        geometry.dispose();
      };
    };
    return a;
  }, [base]);
  useEffect(() => () => disposeArea(area), [area]);
  return <CafeFigure look={look} blueprint={area} />;
}

export function Staff({ states, base, bubbleRef, looks }: {
  states: StaffStates;
  looks: Record<CafeRole, CafeCharacterLook>;
  base: { faces: THREE.Material; edges: THREE.LineBasicMaterial };
  bubbleRef: RefObject<HTMLDivElement | null>;
}) {
  const head = useRef(new THREE.Vector3());
  const feet = useRef(new THREE.Vector3());
  useFrame(({ camera, size }) => {
    const el = bubbleRef.current;
    const busy = busySeat(states);
    if (!el) return;
    if (!busy) { hideBubbleNode(el); return; }
    const seat = busy.at;
    head.current.set(seat[0], 1.55, seat[2]).project(camera);
    feet.current.set(seat[0], 0, seat[2]).project(camera);
    showBubbleNode(el, head.current, feet.current, size, camera, { preferBelow: bubbleHangsBelow(busy.role as CafeRole), keepWallMapClear: bubbleKeepsWallMapClear(busy.role as CafeRole) });
  });
  return (
    <group>
      {SEATS.map(({ role, at }) => {
        const state = states[role] ?? "idle";
        return (
          <group key={role} position={at}>
            {isAgentBlueprint(state, true) ? <BusyFigure base={base} look={looks[role as CafeRole]} /> : <CafeFigure look={looks[role as CafeRole]} />}
          </group>
        );
      })}
    </group>
  );
}
