"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { MISSION_BOARD, missionLampX } from "@/lib/cafe/layout";
import { MISSION_STATUS_LIGHTS, MISSION_STEP_COLOURS, emptyMissionBoard } from "@/lib/cafe/missionBoard";
import { MISSION_STEP_IDS, type MissionBoardProps } from "@/lib/contracts/cafe";

const STRIP_INDEX = MISSION_STEP_IDS.length;
const IDLE_BOARD = emptyMissionBoard({ title: "", isDemo: false, status: "queued" });
const noRaycast = () => null;

export function MissionBoardLamps({ board = IDLE_BOARD }: Partial<MissionBoardProps>) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const { lamp, strip, faceZ } = MISSION_BOARD;
    const face = new THREE.Object3D();
    const colour = new THREE.Color();
    const place = (i: number, x: number, y: number, width: number, height: number, fill: string) => {
      face.position.set(x, y, faceZ);
      face.scale.set(width, height, 1);
      face.updateMatrix();
      m.setMatrixAt(i, face.matrix);
      m.setColorAt(i, colour.set(fill));
    };
    MISSION_STEP_IDS.forEach((id, i) => {
      const state = board.steps[id];
      const height = state === "stopped" ? lamp.height * lamp.stoppedHeight : lamp.height;
      const y = lamp.y - (lamp.height - height) / 2;
      const lit = state === "todo" ? 0 : 1;
      place(i, missionLampX(i), y, lamp.width * lit, height * lit, MISSION_STEP_COLOURS[state]);
    });
    place(STRIP_INDEX, strip.x, strip.y, strip.width, strip.height, MISSION_STATUS_LIGHTS[board.status]);
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [board]);

  return (
    <instancedMesh ref={mesh} name="mission-board-lamps" args={[undefined, undefined, STRIP_INDEX + 1]} frustumCulled={false} raycast={noRaycast}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
