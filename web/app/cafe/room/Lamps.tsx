"use client";

import { useMemo } from "react";
import { cafeLightingColor } from "@/lib/theme";
import { Blocks } from "./Blocks";
import type { Block } from "./block";

const NIGHT_GLOW = 1.2;

export function Lamps({ shades, bulbs, night }: { shades: Block[]; bulbs: Block[]; night: boolean }) {
  const tint = useMemo(() => (night ? { glow: cafeLightingColor.lampGlow } : undefined), [night]);
  return (
    <group name="lamps">
      <group name="lamp-shades">
        <Blocks blocks={shades} />
      </group>
      <group name="lamp-bulbs">
        <Blocks blocks={bulbs} shadows={false} lit={night ? NIGHT_GLOW : 0} tint={tint} />
      </group>
    </group>
  );
}
