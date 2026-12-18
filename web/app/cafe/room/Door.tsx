"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { CafeDoorOpenRef } from "@/lib/contracts/cafe";
import { DOOR_SWING } from "@/lib/cafe/layout";
import { Blocks } from "./Blocks";
import { buildDoorLeaf } from "./shell";

const LEAF_BLOCKS = buildDoorLeaf();

// The glass door: a leaf hinged at DOOR_SWING. Each frame it reads doorOpen.current (0 shut .. 1 open) and turns.
// Nothing re-renders; no doorOpen means the door stays shut.
export function Door({ doorOpen }: { doorOpen?: CafeDoorOpenRef }) {
  const leaf = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!leaf.current || !doorOpen) return;
    const open = Math.min(1, Math.max(0, doorOpen.current));
    // A positive angle about y moves the free edge (+z) towards +x, i.e. inward; negative is outward.
    leaf.current.rotation.y = (DOOR_SWING.outward ? -1 : 1) * DOOR_SWING.openAngle * open;
  });
  return (
    <group ref={leaf} position={[DOOR_SWING.hingeX, 0, DOOR_SWING.hingeZ]}>
      <Blocks blocks={LEAF_BLOCKS} shadows={false} />
    </group>
  );
}
