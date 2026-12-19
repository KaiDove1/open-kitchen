"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAFE_BUILDING_IDS } from "@/lib/contracts/cafe";
import { PLUG } from "@/lib/cafe/plugGlow";
import { NEON_COLOURS } from "./neonColours";
import type { PlugSlots } from "./PlugGlows";

type Totals = { count: number; x: number; z: number; pulse: number };

export function PlugLights({ slots, night }: { slots: PlugSlots; night: boolean }) {
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const totals = useRef<Totals[]>(CAFE_BUILDING_IDS.map(() => ({ count: 0, x: 0, z: 0, pulse: 0 })));
  useFrame(() => {
    for (const total of totals.current) {
      total.count = 0;
      total.x = 0;
      total.z = 0;
      total.pulse = 0;
    }
    for (const key in slots.current) {
      const slot = slots.current[key];
      if (!slot.building) continue;
      const total = totals.current[CAFE_BUILDING_IDS.indexOf(slot.building)];
      total.count += 1;
      total.x += slot.x;
      total.z += slot.z;
      total.pulse = Math.max(total.pulse, slot.pulse);
    }
    for (let i = 0; i < CAFE_BUILDING_IDS.length; i++) {
      const light = lights.current[i];
      if (!light) continue;
      const total = totals.current[i];
      if (total.count === 0) {
        light.intensity = 0;
        continue;
      }
      light.position.set(total.x / total.count + PLUG.light.offsetX, PLUG.light.height, total.z / total.count + PLUG.light.offsetZ);
      light.color.copy(NEON_COLOURS[CAFE_BUILDING_IDS[i]]);
      light.intensity = (night ? PLUG.light.night : PLUG.light.day) * Math.min(total.count, PLUG.light.mostRobots) * (1 + total.pulse);
    }
  });
  return (
    <>
      {CAFE_BUILDING_IDS.map((id, i) => (
        <pointLight key={id} ref={(l) => { lights.current[i] = l; }} intensity={0} distance={PLUG.light.distance} />
      ))}
    </>
  );
}
