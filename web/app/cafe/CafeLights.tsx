"use client";

import type { ArtStyle } from "@/app/styles/artStyles";
import type { CafeLightingMode } from "@/lib/contracts/cafeLook";
import { cafeLightingColor } from "@/lib/theme";

const NIGHT_AMBIENT = 0.3;
const NIGHT_SUN = 0.25;
const LAMP_POWER = 16;
const LAMP_REACH = 12;

export function CafeLights({ style, lighting }: { style: ArtStyle; lighting: CafeLightingMode }) {
  const night = lighting === "night";
  return (
    <>
      <hemisphereLight
        args={[night ? cafeLightingColor.nightLight : style.palette.wall, style.palette.floor, night ? NIGHT_AMBIENT : style.ambient]}
      />
      <directionalLight
        position={[3, 6, 4]}
        intensity={night ? NIGHT_SUN : style.light}
        color={night ? cafeLightingColor.nightLight : (style.lightColor ?? "#ffffff")}
        castShadow={style.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      <pointLight
        position={[0, 1.6, 0]}
        intensity={night ? LAMP_POWER : 0}
        distance={LAMP_REACH}
        color={cafeLightingColor.lampGlow}
      />
    </>
  );
}
