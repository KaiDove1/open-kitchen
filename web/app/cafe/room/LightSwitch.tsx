"use client";

import { useState } from "react";
import type { CafeHoverPoint } from "@/lib/contracts/cafe";
import { LIGHT_SWITCH } from "@/lib/cafe/layout";
import { cafeLightingColor } from "@/lib/theme";
import { hex } from "./block";

const HIT_SIZE = 0.3;

export function LightSwitch({
  night,
  onLightSwitch,
  onLightSwitchHover,
}: {
  night: boolean;
  onLightSwitch?: () => void;
  onLightSwitchHover?: (point: CafeHoverPoint | null) => void;
}) {
  const [hover, setHover] = useState(false);
  const ownsCursor = !onLightSwitchHover;
  const plate = night ? cafeLightingColor.switchPlate : hex("white");
  return (
    <group name="light-switch" position={[LIGHT_SWITCH.x + 0.02, LIGHT_SWITCH.y, LIGHT_SWITCH.z]}>
      <mesh name="light-switch-plate">
        <boxGeometry args={[0.04, 0.2, 0.13]} />
        <meshStandardMaterial color={hover ? hex("glow") : plate} roughness={0.85} flatShading />
      </mesh>
      <mesh name="light-switch-rocker" position={[0.03, night ? -0.03 : 0.03, 0]}>
        <boxGeometry args={[0.03, 0.07, 0.06]} />
        <meshStandardMaterial color={hex(night ? "dark" : "orange")} roughness={0.85} flatShading />
      </mesh>
      <mesh
        name="light-switch-hit"
        onClick={(e) => {
          e.stopPropagation();
          onLightSwitch?.();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          if (ownsCursor) document.body.style.cursor = "pointer";
          onLightSwitchHover?.({ clientX: e.nativeEvent.clientX, clientY: e.nativeEvent.clientY });
        }}
        onPointerMove={(e) => {
          onLightSwitchHover?.({ clientX: e.nativeEvent.clientX, clientY: e.nativeEvent.clientY });
        }}
        onPointerOut={() => {
          setHover(false);
          if (ownsCursor) document.body.style.cursor = "";
          onLightSwitchHover?.(null);
        }}
      >
        <boxGeometry args={[HIT_SIZE, HIT_SIZE, HIT_SIZE]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}
