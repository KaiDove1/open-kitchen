"use client";

import type { CafeHoverPoint } from "@/lib/contracts/cafe";
import { LIGHT_SWITCH } from "@/lib/cafe/layout";
import { cafeLightingColor } from "@/lib/theme";
import { hex } from "./block";
import { Clickable } from "./Clickable";
import { box, bitsGeometry } from "./propBits";

const HIT_SIZE: [number, number, number] = [0.3, 0.3, 0.3];
const SWITCH_OUTLINE = bitsGeometry([box([0, 0, 0], [0.04, 0.2, 0.13], "white"), box([0.03, 0, 0], [0.03, 0.1, 0.06], "white")]);

export function LightSwitch({
  night,
  onLightSwitch,
  onLightSwitchHover,
}: {
  night: boolean;
  onLightSwitch?: () => void;
  onLightSwitchHover?: (point: CafeHoverPoint | null) => void;
}) {
  const plate = night ? cafeLightingColor.switchPlate : hex("white");
  return (
    <Clickable
      name="light-switch"
      geometry={SWITCH_OUTLINE}
      position={[LIGHT_SWITCH.x + 0.02, LIGHT_SWITCH.y, LIGHT_SWITCH.z]}
      hitSize={HIT_SIZE}
      ownsCursor={!onLightSwitchHover}
      onPoint={onLightSwitchHover}
      onActivate={() => onLightSwitch?.()}
    >
      <mesh name="light-switch-plate">
        <boxGeometry args={[0.04, 0.2, 0.13]} />
        <meshStandardMaterial color={plate} roughness={0.85} flatShading />
      </mesh>
      <mesh name="light-switch-rocker" position={[0.03, night ? -0.03 : 0.03, 0]}>
        <boxGeometry args={[0.03, 0.07, 0.06]} />
        <meshStandardMaterial color={hex(night ? "dark" : "orange")} roughness={0.85} flatShading />
      </mesh>
    </Clickable>
  );
}
