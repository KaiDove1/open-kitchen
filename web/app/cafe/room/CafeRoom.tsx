"use client";

import { useMemo } from "react";
import type { CafeRoomProps } from "@/lib/contracts/cafe";
import { cafeLightingColor } from "@/lib/theme";
import { Blocks } from "./Blocks";
import { CafeProps } from "./CafeProps";
import { Door } from "./Door";
import { Lamps } from "./Lamps";
import { LightSwitch } from "./LightSwitch";
import { buildCafeParts } from "./coffeeShop";

export function CafeRoom({ floor, doorOpen, lighting, onLightSwitch, onLightSwitchHover }: CafeRoomProps) {
  const ownFloor = floor === undefined;
  const night = lighting === "night";
  const parts = useMemo(() => buildCafeParts({ withFloor: ownFloor }), [ownFloor]);
  const outside = useMemo(() => [...parts.backdrop, ...parts.tools], [parts]);
  const bulbs = useMemo(() => [...parts.bulbs, ...parts.backdropBulbs], [parts]);
  const wallTint = useMemo(() => (night ? { pane: cafeLightingColor.nightWindow } : undefined), [night]);
  return (
    <group>
      {floor}
      <Blocks blocks={parts.blocks} tint={wallTint} />
      <Lamps shades={parts.shades} bulbs={bulbs} night={night} />
      <group name="outside">
        <Blocks blocks={outside} shadows={false} />
      </group>
      <Door doorOpen={doorOpen} />
      <CafeProps />
      <LightSwitch night={night} onLightSwitch={onLightSwitch} onLightSwitchHover={onLightSwitchHover} />
    </group>
  );
}

export default CafeRoom;
