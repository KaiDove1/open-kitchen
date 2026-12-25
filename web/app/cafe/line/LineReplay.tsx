"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { CAFE_ROLE_LABELS, CAFE_TEST_IDS, CAFE_TEXT } from "@/lib/contracts/cafe";
import type { CafeFrame, CafeReplayProps, CafeRole } from "@/lib/contracts/cafe";
import { CAFE_ART, CAFE_LIGHTING, CAFE_LINE_TINT } from "@/lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "@/lib/contracts/cafeMenu";
import { handoffVisible } from "@/lib/cafe/cafeTimeline";
import { LINE_CAMERA } from "@/lib/cafe/cameraFrame";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";
import { bubbleHangsBelow, placementAt } from "@/lib/cafe/placement";
import { outlineSegments, screenDotPixels, screenDotWallClearance, wallPoint, WALL_MAP_PIN_LIFT } from "@/lib/cafe/wallMap";
import { cafeReplayColor } from "@/lib/theme";
import { BuildingLabelLayer, BuildingLabelProjector } from "../BuildingLabels";
import { hideHoverLabel, showHoverLabel } from "../hoverLabel";
import type { Hover } from "../hoverLabel";
import { useClockAttr } from "../useClockAttr";
import { useOnScreen } from "../useOnScreen";
import { MissionBoardLamps } from "../room/MissionBoardLamps";
import { HOTSPOTS } from "./hotspots";
import { LineClock } from "./LineClock";
import { LineAgents, type AgentDrive, type AgentPick, type AgentRegistry } from "./LineAgents";
import { LineRoom } from "./LineRoom";
import { SunGlow } from "../SunGlow";
import { dotTexture } from "./lineGeometry";

const NIGHT = LINE_STYLE.night;
const HEAD_HEIGHT = 1.9;
const HANDOFF_Y = 0.95;
const MAX_HANDOFF_PAIRS = 12;

type Latest = { frame: CafeFrame; selected: CafeRole | null };

function fitZoom(camera: THREE.OrthographicCamera, width: number, height: number) {
  camera.zoom = Math.min(width / LINE_CAMERA.fitWidthMetres, height / LINE_CAMERA.fitHeightMetres);
  camera.updateProjectionMatrix();
}

function Fit() {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    fitZoom(camera, size.width, size.height);
  }, [camera, size]);
  return null;
}

function Stats() {
  const gl = useThree((s) => s.gl);
  const last = useRef(0);
  useFrame(({ clock }) => {
    const el = document.querySelector(`[data-testid="${CAFE_TEST_IDS.stats}"]`);
    if (clock.elapsedTime - last.current < 1 || !el) return;
    last.current = clock.elapsedTime;
    const { render, memory } = gl.info;
    el.textContent = `draw calls ${render.calls}, triangles ${render.triangles}, geometries ${memory.geometries}`;
  });
  return null;
}

function placeBubble(node: HTMLDivElement, at: THREE.Vector3 | null, size: { width: number; height: number }, below: boolean) {
  if (!at) {
    node.style.opacity = "0";
    return;
  }
  node.style.transform = `translate(${(((at.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - at.y) / 2) * size.height).toFixed(1)}px) translate(-50%, ${below ? "6px" : "-100%"})`;
  node.style.opacity = "1";
}

function Bubble({ latest, registry, el }: { latest: RefObject<Latest>; registry: AgentRegistry; el: RefObject<HTMLDivElement | null> }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useRef(new THREE.Vector3());
  useFrame(() => {
    const node = el.current;
    if (!node) return;
    const role = latest.current.frame.bubble?.role;
    const object = role ? registry.current[role]?.object : null;
    const below = !!role && bubbleHangsBelow(role);
    placeBubble(
      node,
      object ? object.getWorldPosition(v.current).add(new THREE.Vector3(0, below ? 0 : HEAD_HEIGHT, 0)).project(camera) : null,
      size,
      below,
    );
  });
  return null;
}

function Handoff({ latest, tRef, registry, mode }: { latest: RefObject<Latest>; tRef: Readonly<{ current: number }>; registry: AgentRegistry; mode: LineMode }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_HANDOFF_PAIRS * 6), 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  const material = useMemo(() => new THREE.LineBasicMaterial({ color: LINE_STYLE.accent }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(() => {
    material.color.set(mode === "night" ? NIGHT.accent : LINE_STYLE.accent);
    const handoff = latest.current.frame.handoff;
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    let count = 0;
    if (handoffVisible(handoff, tRef.current) && handoff) {
      for (const from of handoff.fromRoles) {
        for (const to of handoff.toRoles) {
          const a = registry.current[from]?.object;
          const b = registry.current[to]?.object;
          if (from === to || !a || !b || count >= MAX_HANDOFF_PAIRS) continue;
          attr.setXYZ(count * 2, a.position.x, HANDOFF_Y, a.position.z);
          attr.setXYZ(count * 2 + 1, b.position.x, HANDOFF_Y, b.position.z);
          count++;
        }
      }
    }
    attr.needsUpdate = true;
    geometry.setDrawRange(0, count * 2);
  });
  return <lineSegments geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />;
}

function Pins({ pins, mode }: { pins: CafeFrame["pins"]; mode: LineMode }) {
  const pinPixels = screenDotPixels(useThree((s) => s.size.width));
  const texture = useMemo(() => dotTexture(), []);
  const outline = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(outlineSegments(), 3));
    return g;
  }, []);
  const dots = useMemo(() => {
    const placed = pins.filter((p) => p.x !== null && p.y !== null && p.placement !== "off_map" && p.state !== "hidden");
    const positions = new Float32Array(placed.length * 3);
    const colours = new Float32Array(placed.length * 3);
    const strong = new THREE.Color(LINE_STYLE.accent);
    const faded = strong.clone().lerp(new THREE.Color("#9aa0a8"), 0.75);
    placed.forEach((p, i) => {
      const [x, y, z] = wallPoint(p.x!, p.y!, WALL_MAP_PIN_LIFT);
      positions.set([x, y, z], i * 3);
      (p.state === "faded" ? faded : strong).toArray(colours, i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    return g;
  }, [pins]);
  useEffect(() => () => { texture.dispose(); outline.dispose(); }, [texture, outline]);
  useEffect(() => () => dots.dispose(), [dots]);
  const points = useRef<THREE.Points>(null);
  const forward = useRef(new THREE.Vector3());
  useFrame(({ camera }) => {
    if (!points.current) return;
    camera.getWorldDirection(forward.current);
    const clearance = screenDotWallClearance(forward.current.z, camera.zoom, pinPixels);
    points.current.position.copy(forward.current).multiplyScalar(-clearance);
  });
  return (
    <group>
      <lineSegments geometry={outline} frustumCulled={false} raycast={() => null}>
        <lineBasicMaterial color={mode === "night" ? NIGHT.dot : LINE_STYLE.day.edgeStrong} transparent opacity={0.8} />
      </lineSegments>
      <points ref={points} geometry={dots} frustumCulled={false} raycast={() => null}>
        <pointsMaterial vertexColors size={pinPixels} sizeAttenuation={false} map={texture} alphaTest={0.3} transparent depthWrite={false} />
      </points>
    </group>
  );
}

export default function LineReplay({
  frame, tRef, selected, onSelect, showStats, lighting = CAFE_LIGHTING.defaultMode, onToggleLighting, onCharacterMenu, tint = CAFE_LINE_TINT.defaultMode,
}: CafeReplayProps) {
  const latest = useRef<Latest>({ frame, selected });
  useLayoutEffect(() => {
    latest.current = { frame, selected };
  }, [frame, selected]);

  const wrapper = useRef<HTMLDivElement>(null);
  const hoverLabel = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const labelLayer = useRef<HTMLDivElement>(null);
  const registry: AgentRegistry = useRef({});
  const pointer = useRef({ clientX: 0, clientY: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  const visible = useOnScreen(wrapper);
  useClockAttr(wrapper);
  const hover = useMemo<Hover>(() => ({ label: hoverLabel, wrapper }), []);
  const mode: LineMode = lighting === "night" ? "night" : "day";
  const style = mode === "day" ? LINE_STYLE.day : LINE_STYLE.night;
  const background = style.background;

  const drive = useCallback<AgentDrive>((spec) => {
    const c = latest.current.frame.characters.find((x) => x.role === spec.role);
    if (!c) return { state: "idle", point: { x: spec.path[0].x, z: spec.path[0].z, heading: 0 }, walking: false };
    const place = placementAt(c, tRef.current);
    return { state: c.state, point: { x: place.x, z: place.z, heading: place.heading }, walking: place.moving, destination: c.destination ?? null };
  }, [tRef]);

  const labelFor = useCallback((id: string | null): string | null => {
    if (!id) return null;
    if (id.startsWith("agent:")) return CAFE_ROLE_LABELS[id.slice(6) as CafeRole] ?? null;
    return HOTSPOTS.find((h) => h.id === id)?.name ?? null;
  }, []);

  const onHover = useCallback((id: string | null) => {
    hoveredRef.current = id;
    setHovered(id);
    const text = labelFor(id);
    if (text) showHoverLabel(hover, text, pointer.current);
    else hideHoverLabel(hover);
  }, [hover, labelFor]);

  const onMove = useCallback((role: string, clientX: number, clientY: number) => {
    pointer.current = { clientX, clientY };
    const text = labelFor(`agent:${role}`);
    if (text) showHoverLabel(hover, text, pointer.current);
  }, [hover, labelFor]);

  const onPick = useCallback((pick: AgentPick) => {
    const role = pick.role as CafeRole;
    onSelect(role);
    onCharacterMenu?.({
      role, clientX: pick.clientX, clientY: pick.clientY, opener: pick.kind === "context" ? "canvas-right-click" : "canvas-click",
    });
  }, [onSelect, onCharacterMenu]);


  const bubbleText = frame.bubble?.text;
  const bubbleBorder = frame.bubble?.error ? cafeReplayColor.error : "transparent";

  return (
    <div
      ref={wrapper}
      {...{ [CAFE_LIGHTING.testAttr]: lighting, [CAFE_ART.testAttr]: "line", [CAFE_LINE_TINT.testAttr]: tint }}
      role="img"
      aria-label={CAFE_TEXT.canvasLabel}
      data-testid={CAFE_TEST_IDS.canvas}
      style={{ position: "relative", width: "100%", height: "100%", minHeight: 320, background }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerMove={(e) => {
        pointer.current = { clientX: e.clientX, clientY: e.clientY };
        const text = labelFor(hoveredRef.current);
        if (text) showHoverLabel(hover, text, pointer.current);
      }}
    >
      <Canvas
        orthographic
        dpr={[1, 2]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: LINE_CAMERA.position, zoom: 60, near: -60, far: 120 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={[background]} />
        <Fit />
        <LineRoom
          mode={mode}
          hovered={hovered}
          onHover={onHover}
          onToggle={onToggleLighting ?? (() => {})}
          withTools
          tint={tint}
        />
        <LineAgents
          mode={mode}
          hovered={hovered}
          onHover={onHover}
          registry={registry}
          drive={drive}
          selected={selected}
          onPick={onPick}
          onMove={onMove}
          tint={tint}
        />
        <SunGlow style="line" night={mode === "night"} />
        <LineClock mode={mode} />
        <Pins pins={frame.pins} mode={mode} />
        {frame.board && <MissionBoardLamps board={frame.board} />}
        <Handoff latest={latest} tRef={tRef} registry={registry} mode={mode} />
        <Bubble latest={latest} registry={registry} el={bubbleRef} />
        <BuildingLabelProjector layer={labelLayer} />
        {showStats && <Stats />}
        <OrbitControls
          target={LINE_CAMERA.target}
          minPolarAngle={LINE_CAMERA.minPolarAngle}
          maxPolarAngle={LINE_CAMERA.maxPolarAngle}
          minAzimuthAngle={LINE_CAMERA.minAzimuthAngle}
          maxAzimuthAngle={LINE_CAMERA.maxAzimuthAngle}
          enablePan={false}
          minZoom={LINE_CAMERA.minZoom}
          maxZoom={LINE_CAMERA.maxZoom}
        />
      </Canvas>
      <BuildingLabelLayer layer={labelLayer} look={mode === "day" ? "line-day" : "line-night"} accented={mode === "day" && tint === "colour"} />
      <div ref={bubbleRef} style={{ ...bubbleStyle, ...(mode === "night" ? bubbleNight : null), border: `1px solid ${bubbleBorder === "transparent" ? style.leaderColour : bubbleBorder}` }}>
        {bubbleText}
      </div>
      <div ref={hoverLabel} data-testid={CAFE_MENU_TEST_IDS.hoverLabel} style={hoverStyle} />
      {showStats && <div data-testid={CAFE_TEST_IDS.stats} style={statsStyle} />}
    </div>
  );
}

const bubbleStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, pointerEvents: "none", opacity: 0, whiteSpace: "nowrap",
  maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis",
  padding: "3px 9px", background: "rgba(246,245,242,0.95)", color: "#3a3f47", borderRadius: 2,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 12,
};
const bubbleNight: CSSProperties = {
  background: "rgba(7,8,11,0.88)", color: "#cfd6e0", fontFamily: "var(--font-geist-mono), monospace", fontSize: 11,
};
const hoverStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, display: "none", pointerEvents: "none", whiteSpace: "nowrap",
  padding: "2px 8px", background: cafeReplayColor.bubbleBg, color: cafeReplayColor.bubbleInk, borderRadius: 4,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 12, boxShadow: "0 1px 3px #0005",
};
const statsStyle: CSSProperties = {
  position: "absolute", left: 8, bottom: 8, padding: "4px 8px", background: "#000a", color: "#fff",
  fontFamily: "var(--font-geist-mono), monospace", fontSize: 12,
};
