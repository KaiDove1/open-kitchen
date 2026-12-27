"use client";

import { useRef, type CSSProperties, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BUILDING_SIGNS, CAFE_BUILDING_IDS } from "@/lib/contracts/cafe";
import type { CafeBuildingId } from "@/lib/contracts/cafe";
import { TOOL_BUILDING_SITES } from "@/lib/cafe/layout";
import { cafeBuildingAccent } from "@/lib/theme";

export type SignLook = "pixel" | "line-day" | "line-night";

export const SIGN_TEST_ID = (id: CafeBuildingId) => `cafe-sign-${id}`;

const AFTER_CAMERA_AIM_BEFORE_BUBBLE = -0.5;

const SIGN_FONT = "var(--font-geist-sans), system-ui, sans-serif";
const SIGN_FONT_NIGHT = "var(--font-geist-mono), ui-monospace, monospace";

const LOOKS: Record<SignLook, CSSProperties> = {
  pixel: { background: "#fffdf6", color: "#2d1e2f", border: "1px solid #2d1e2f", fontFamily: SIGN_FONT, fontWeight: 600 },
  "line-day": { background: "rgba(246,245,242,0.92)", color: "#3a3f47", border: "1px solid #8d929a", fontFamily: SIGN_FONT, fontWeight: 500 },
  "line-night": {
    background: "rgba(7,8,11,0.78)", color: "#cfd6e0", border: "1px solid #6b7280", fontFamily: SIGN_FONT_NIGHT,
    letterSpacing: "0.06em", textTransform: "lowercase",
  },
};

export function BuildingLabelProjector({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const point = useRef(new THREE.Vector3());
  const nodes = useRef<Partial<Record<CafeBuildingId, HTMLElement>>>({});

  useFrame(() => {
    const root = layer.current;
    if (!root) return;
    camera.updateMatrixWorld();
    for (const id of CAFE_BUILDING_IDS) {
      let el = nodes.current[id];
      if (!el || !el.isConnected) {
        el = root.querySelector<HTMLElement>(`[data-building="${id}"]`) ?? undefined;
        if (!el) continue;
        nodes.current[id] = el;
      }
      const [x, y, z] = TOOL_BUILDING_SITES[id].sign;
      point.current.set(x, y, z).project(camera);
      const visible = point.current.z < 1;
      el.style.display = visible ? "block" : "none";
      el.style.visibility = "visible";
      if (visible) {
        el.style.transform = `translate(${(((point.current.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - point.current.y) / 2) * size.height).toFixed(1)}px) translate(-50%, -50%)`;
      }
    }
  }, AFTER_CAMERA_AIM_BEFORE_BUBBLE);
  return null;
}

export function BuildingLabelLayer({ layer, look, accented = false }: { layer: RefObject<HTMLDivElement | null>; look: SignLook; accented?: boolean }) {
  return (
    <div ref={layer} style={layerStyle} aria-hidden>
      {CAFE_BUILDING_IDS.map((id) => (
        <div key={id} data-building={id} data-testid={SIGN_TEST_ID(id)} style={{ ...chipStyle, ...LOOKS[look], ...(accented ? { border: `1px solid ${cafeBuildingAccent[id]}` } : null) }}>
          {BUILDING_SIGNS[id]}
        </div>
      ))}
    </div>
  );
}

const layerStyle: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" };
const chipStyle: CSSProperties = {
  position: "absolute", left: 0, top: 0, visibility: "hidden", padding: "1px 7px", borderRadius: 2, fontSize: 11,
  lineHeight: "16px", whiteSpace: "nowrap", willChange: "transform",
};
