"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { getArtStyle } from "@/app/styles/artStyles";
import { StyleProvider } from "@/app/styles/CornerScene";
import CafeArtButton from "@/components/CafeArtButton";
import LightSwitchButton from "@/components/LightSwitchButton";
import { useCafeArtMode } from "@/components/useCafeArtMode";
import { useCafeLighting } from "@/components/useCafeLighting";
import { useCafeLooks } from "@/components/useCafeLooks";
import { CAFE_ROLES, CAFE_TEST_IDS } from "@/lib/contracts/cafe";
import type { CafeHoverPoint, CafeRole } from "@/lib/contracts/cafe";
import { CAFE_ART, CAFE_CHARACTER_STYLE_PICK, CAFE_LIGHTING, CAFE_LIGHTING_TEXT, mergeCafeAppearance, parseCafeArtParam } from "@/lib/contracts/cafeLook";
import type { CafeCharacterLook } from "@/lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "@/lib/contracts/cafeMenu";
import { CAFE_APPEARANCE } from "@/lib/cafe/appearance";
import { PIXEL_CAMERA } from "@/lib/cafe/cameraFrame";
import { staticCafeFrame } from "@/lib/cafe/staticFrame";
import { cafeLightingColor } from "@/lib/theme";
import { BuildingLabelLayer, BuildingLabelProjector } from "./BuildingLabels";
import { CafeLights } from "./CafeLights";
import LineReplay from "./line/LineReplay";
import { CHARACTER_STATES, STATE_LABEL } from "@/lib/cafe/characterState";
import { DESKS, type AgentRole } from "@/lib/cafe/layout";
import { CafeRoom } from "./room/CafeRoom";
import { InstancedFloor } from "./InstancedFloor";
import { Staff, type StaffStates } from "./Staff";

const PIXEL = getArtStyle("pixel");
const BLUEPRINT = getArtStyle("blueprint");
const BLUEPRINT_OPACITY = 0.45; // same as the prototype
const PIXEL_SCALE = 0.3; // render at 30% resolution, then scale up with sharp pixels
const BUBBLE_TEXT = "Reading this week's supplier prices"; // demo text, shown in the bubble and in the text alternative
const roleName = (r: string) => r.replace("_", " ");

// Demo only: `/cafe?agent=scout_1&state=working`. Default: scout_1 is working so its blueprint body shows.
// `?state=idle` turns it off. `?floor=boxes` draws the old one-mesh-per-tile floor (for the draw-call comparison).
// `?stats` shows the draw-call count.
function readQuery() {
  const q = new URLSearchParams(window.location.search);
  const state = CHARACTER_STATES.find((s) => s === q.get("state")) ?? "working";
  const agent = (q.get("agent") ?? "scout_1") as AgentRole;
  return {
    states: { [agent]: state } as StaffStates,
    boxes: q.get("floor") === "boxes",
    stats: q.has("stats"),
    art: parseCafeArtParam(q.get(CAFE_ART.param)),
  };
}

const NO_SELECT = () => {};
const TIME_ZERO = { current: 0 };

// Writes renderer.info into a plain element, once a second, so the count can be read without devtools.
function Stats() {
  const gl = useThree((s) => s.gl);
  const last = useRef(0);
  useFrame(({ clock }) => {
    const el = document.getElementById("cafe-stats");
    if (clock.elapsedTime - last.current < 1 || !el) return;
    last.current = clock.elapsedTime;
    const { render, memory } = gl.info;
    el.textContent = `draw calls ${render.calls}, triangles ${render.triangles}, geometries ${memory.geometries}`;
  });
  return null;
}

export default function CafeCanvas() {
  const [query] = useState(readQuery);
  const { states, boxes } = query;
  const [art, toggleArt] = useCafeArtMode(query.art);
  const labelLayer = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);
  const [lighting, toggleLighting] = useCafeLighting();
  const { overrides } = useCafeLooks();
  const looks = useMemo(() => {
    const table = mergeCafeAppearance(CAFE_APPEARANCE, overrides);
    return Object.fromEntries(
      CAFE_ROLES.map((role) => [role, { role, style: CAFE_CHARACTER_STYLE_PICK, appearance: table[role] }]),
    ) as Record<CafeRole, CafeCharacterLook>;
  }, [overrides]);
  const onLightSwitchHover = useCallback((point: CafeHoverPoint | null) => {
    const el = hoverRef.current;
    const box = el?.parentElement?.getBoundingClientRect();
    if (!el || !box) return;
    if (point) {
      el.textContent = CAFE_LIGHTING_TEXT.switchHover;
      el.style.transform = `translate(${point.clientX - box.left + 14}px, ${point.clientY - box.top + 14}px)`;
      el.style.display = "block";
    } else {
      el.style.display = "none";
    }
  }, []);
  const background = lighting === "night" ? cafeLightingColor.nightBackground : PIXEL.background;

  // Two materials for the busy agents (each agent clones them): see-through blue faces and white edge lines.
  const base = useMemo(
    () => ({
      faces: new THREE.MeshBasicMaterial({
        color: BLUEPRINT.palette.wall, transparent: true, opacity: BLUEPRINT_OPACITY, depthWrite: false,
      }),
      edges: new THREE.LineBasicMaterial({ color: BLUEPRINT.edges, transparent: true }),
    }),
    [],
  );
  useEffect(() => () => { base.faces.dispose(); base.edges.dispose(); }, [base]);

  const working = (Object.keys(states) as AgentRole[]).filter((r) => states[r] === "working");
  const status = working.length
    ? working.map((r) => `${roleName(r)} is ${STATE_LABEL.working.toLowerCase()}: ${BUBBLE_TEXT}`).join(". ")
    : "Nobody is working right now.";
  const who = ["manager", ...DESKS.map((d) => d.role)].map(roleName).join(", ");

  const lineFrame = useMemo(() => {
    const first = (Object.keys(states) as AgentRole[]).find((r) => states[r] === "working");
    return staticCafeFrame(states, first ? { role: first, text: BUBBLE_TEXT } : null);
  }, [states]);

  if (art === "line") {
    return (
      <div style={{ position: "relative", height: "100%" }}>
        <h1 style={srOnly}>The cafe</h1>
        <LineReplay
          frame={lineFrame}
          tRef={TIME_ZERO}
          speed={1}
          selected={null}
          onSelect={NO_SELECT}
          showStats={query.stats}
          lighting={lighting}
          onToggleLighting={toggleLighting}
          art="line"
        />
        <div style={{ position: "absolute", top: 8, right: 8, display: "flex", gap: 8 }}>
          <CafeArtButton mode={art} onToggle={toggleArt} />
          <LightSwitchButton mode={lighting} onToggle={toggleLighting} />
        </div>
      </div>
    );
  }

  return (
    <div data-testid={CAFE_TEST_IDS.canvas} style={{ position: "relative", height: "100%" }} {...{ [CAFE_LIGHTING.testAttr]: lighting, [CAFE_ART.testAttr]: "pixel" }}>
      <h1 style={srOnly}>The cafe</h1>
      <Canvas
        role="img"
        aria-label={`3D view of the cafe room with ${DESKS.length + 1} staff: ${who}. ${status}`}
        shadows
        dpr={PIXEL_SCALE}
        gl={{ antialias: false }}
        camera={{ position: PIXEL_CAMERA.position, fov: PIXEL_CAMERA.fov }}
        style={{ imageRendering: "pixelated" }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; }}
      >
        <color attach="background" args={[background]} />
        <StyleProvider style={PIXEL}>
          <CafeLights style={PIXEL} lighting={lighting} />
          <CafeRoom
            floor={boxes ? undefined : <InstancedFloor style={PIXEL} />}
            lighting={lighting}
            onLightSwitch={toggleLighting}
            onLightSwitchHover={onLightSwitchHover}
          />
          <Staff states={states} base={base} bubbleRef={bubbleRef} looks={looks} />
        </StyleProvider>
        <BuildingLabelProjector layer={labelLayer} />
        {query.stats && <Stats />}
        {/* Fixed three-quarter view: small zoom and a little turn only, no free spinning. */}
        <OrbitControls
          target={PIXEL_CAMERA.target}
          enablePan={false}
          minDistance={PIXEL_CAMERA.minDistance}
          maxDistance={PIXEL_CAMERA.maxDistance}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={1.15}
          minAzimuthAngle={0.5}
          maxAzimuthAngle={0.9}
        />
      </Canvas>
      <p style={srOnly}>Staff shown: {who}. {status}</p>
      {/* Plain HTML over the canvas, so text stays crisp and never pixelated. */}
      <BuildingLabelLayer layer={labelLayer} look="pixel" />
      <div ref={bubbleRef} style={bubbleStyle}>{BUBBLE_TEXT}</div>
      <div ref={hoverRef} data-testid={CAFE_MENU_TEST_IDS.hoverLabel} style={hoverStyle} />
      <div style={{ position: "absolute", top: 8, right: 8, display: "flex", gap: 8 }}>
        <CafeArtButton mode={art} onToggle={toggleArt} />
        <LightSwitchButton mode={lighting} onToggle={toggleLighting} />
      </div>
      {query.stats && <div id="cafe-stats" style={statsStyle} />}
    </div>
  );
}

const bubbleStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, pointerEvents: "none", opacity: 0, whiteSpace: "nowrap",
  padding: "4px 10px", background: "#ffffff", color: "#2d1e2f", borderRadius: 6,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 13, boxShadow: "0 1px 3px #0005",
};
const hoverStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, display: "none", pointerEvents: "none", whiteSpace: "nowrap",
  padding: "2px 8px", background: "#ffffff", color: "#2d1e2f", borderRadius: 4,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 12, boxShadow: "0 1px 3px #0005",
};
const statsStyle: CSSProperties = {
  position: "absolute", left: 8, bottom: 8, padding: "4px 8px", background: "#000a", color: "#fff",
  fontFamily: "var(--font-geist-mono), monospace", fontSize: 12,
};
const srOnly: CSSProperties = {
  position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden",
  clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0,
};
