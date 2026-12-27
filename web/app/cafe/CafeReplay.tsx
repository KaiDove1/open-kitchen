"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { getArtStyle } from "@/app/styles/artStyles";
import { disposeArea, makeArea, StyleProvider } from "@/app/styles/CornerScene";
import type { BlueprintArea } from "@/app/styles/CornerScene";
import { cafeLightingColor, cafeReplayColor, replayMapColor } from "@/lib/theme";
import { CAFE_DOOR, CAFE_ROLE_LABELS, CAFE_ROLES, CAFE_TEST_IDS, CAFE_TEXT } from "@/lib/contracts/cafe";
import type { CafeFrame, CafeHoverPoint, CafeReplayProps, CafeRole } from "@/lib/contracts/cafe";
import { CAFE_ART, CAFE_CHARACTER_STYLE_PICK, CAFE_LIGHTING, CAFE_LIGHTING_TEXT, mergeCafeAppearance } from "@/lib/contracts/cafeLook";
import type { CafeAppearanceOverrides, CafeCharacterLook } from "@/lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "@/lib/contracts/cafeMenu";
import type { CafeMenuOpener } from "@/lib/contracts/cafeMenu";
import { CAFE_APPEARANCE } from "@/lib/cafe/appearance";
import { isAgentBlueprint } from "@/lib/cafe/blueprint";
import { doorOpenness, handoffVisible } from "@/lib/cafe/cafeTimeline";
import { PIXEL_CAMERA } from "@/lib/cafe/cameraFrame";
import { DESKS, MANAGER } from "@/lib/cafe/layout";
import type { Vec3 } from "@/lib/cafe/layout";
import { bubbleHangsBelow, bubbleKeepsWallMapClear, placementAt } from "@/lib/cafe/placement";
import { bubbleBoxStyle, hideBubbleNode, showBubbleNode } from "./bubbleNode";
import {
  landRings,
  outlineSegments,
  wallPoint,
  WALL_MAP_APPROX_SCALE,
  WALL_MAP_LAND_COLOUR,
  WALL_MAP_PIN_LIFT,
  WALL_MAP_PIN_RADIUS,
} from "@/lib/cafe/wallMap";
import { plugBuilding, PLUG, trackPlug } from "@/lib/cafe/plugGlow";
import { NEON_COLOURS } from "./neonColours";
import type { PlugSlot, PlugTrack } from "@/lib/cafe/plugGlow";
import { CafeRoom } from "./room/CafeRoom";
import { MissionBoardLamps } from "./room/MissionBoardLamps";
import { PlugGlows } from "./PlugGlows";
import { PlugLights } from "./PlugLights";
import { SunGlow } from "./SunGlow";
import { InstancedFloor } from "./InstancedFloor";
import { ALL_BLUEPRINT } from "./Staff";
import { CafeFigure } from "./CafeFigure";
import { CafeLights } from "./CafeLights";
import { BuildingLabelLayer, BuildingLabelProjector } from "./BuildingLabels";
import { useClockAttr } from "./useClockAttr";
import { useOnScreen } from "./useOnScreen";
import { hideHoverLabel, showHoverLabel } from "./hoverLabel";
import type { Hover } from "./hoverLabel";

const PIXEL = getArtStyle("pixel");
const BLUEPRINT = getArtStyle("blueprint");
const BLUEPRINT_OPACITY = 0.45;
const PIXEL_SCALE = 0.3;
const HANDOFF_Y = 0.95;
const BUBBLE_Y = 1.55;

const SEATS = Object.fromEntries(
  [{ role: "manager", seat: MANAGER.stand }, ...DESKS.map((d) => ({ role: d.role as string, seat: d.seat }))].map(
    ({ role, seat }) => [role, seat],
  ),
) as Record<CafeRole, Vec3>;

type Latest = { frame: CafeFrame; selected: CafeRole | null };

type Bodies = {
  groups: Record<string, THREE.Group | null>;
  pixel: Record<string, THREE.Group | null>;
  blue: Record<string, THREE.Group | null>;
  neon: Record<string, THREE.Group | null>;
};

type Plug = {
  materials: Record<string, THREE.MeshStandardMaterial>;
  tracks: Record<string, PlugTrack>;
  slots: Record<string, PlugSlot>;
  seconds: number;
};


function placeCharacters(
  { frame, selected }: Latest,
  t: number,
  bodies: Bodies,
  plug: Plug,
  ring: THREE.Mesh | null,
  el: HTMLDivElement | null,
  head: THREE.Vector3,
  feet: THREE.Vector3,
  camera: THREE.Camera,
  size: { width: number; height: number },
) {
  let speaker: { role: CafeRole; group: THREE.Group } | null = null;
  for (const c of frame.characters) {
    const g = bodies.groups[c.role];
    if (!g) continue;
    const place = placementAt(c, t);
    g.visible = true;
    g.position.set(place.x, 0, place.z);
    g.rotation.y = place.heading;
    const blueprint = isAgentBlueprint(c.state, place.atSeat) || place.moving;
    const px = bodies.pixel[c.role];
    const bp = bodies.blue[c.role];
    const nb = bodies.neon[c.role];
    const plugged = plugBuilding(c.state, place.moving, c.destination);
    const track = (plug.tracks[c.role] ??= { building: null, since: 0 });
    const pulse = trackPlug(track, plugged, plug.seconds);
    plug.slots[c.role] = { building: plugged, x: place.x, z: place.z, pulse };
    const material = plug.materials[c.role];
    if (plugged && material) {
      material.color.copy(NEON_COLOURS[plugged]);
      material.emissive.copy(NEON_COLOURS[plugged]);
      material.emissiveIntensity = PLUG.body.baseEmissive + PLUG.body.flashEmissive * pulse;
    }
    if (px) px.visible = !blueprint && !plugged;
    if (bp) bp.visible = blueprint && !plugged;
    if (nb) nb.visible = !!plugged;
    if (frame.bubble?.role === c.role) {
      speaker = { role: c.role, group: g };
    }
  }
  const sel = selected ? bodies.groups[selected] : null;
  if (ring) {
    ring.visible = !!sel && sel.visible;
    if (sel) ring.position.set(sel.position.x, 0.03, sel.position.z);
  }
  if (!el) return;
  if (!speaker) {
    hideBubbleNode(el);
    return;
  }
  const { role, group } = speaker;
  head.set(group.position.x, BUBBLE_Y, group.position.z).project(camera);
  feet.set(group.position.x, 0, group.position.z).project(camera);
  showBubbleNode(el, head, feet, size, camera, { preferBelow: bubbleHangsBelow(role), keepWallMapClear: bubbleKeepsWallMapClear(role) });
}

type CharacterEvent = {
  stopPropagation: () => void;
  nativeEvent: MouseEvent;
};

function isClickableName(name: string) {
  return name.startsWith("prop-") || name === "light-switch";
}

function firstHitIsClickable(hits: { object: THREE.Object3D }[]) {
  for (let o: THREE.Object3D | null = hits[0]?.object ?? null; o; o = o.parent) {
    if (isClickableName(o.name)) return true;
  }
  return false;
}

function Characters({ latest, tRef, groups, bubbleRef, onSelect, onCharacterMenu, frame, looks, hover, plugSlots }: {
  plugSlots: RefObject<Record<string, PlugSlot>>;
  latest: RefObject<Latest>;
  tRef: Readonly<{ current: number }>;
  groups: RefObject<Record<string, THREE.Group | null>>;
  bubbleRef: RefObject<HTMLDivElement | null>;
  onSelect: (role: CafeRole) => void;
  onCharacterMenu: CafeReplayProps["onCharacterMenu"];
  frame: CafeFrame;
  looks: Record<CafeRole, CafeCharacterLook>;
  hover: Hover;
}) {
  const area = useMemo<BlueprintArea>(() => {
    const base = {
      faces: new THREE.MeshBasicMaterial({
        color: BLUEPRINT.palette.wall, transparent: true, opacity: BLUEPRINT_OPACITY, depthWrite: false,
      }),
      edges: new THREE.LineBasicMaterial({ color: BLUEPRINT.edges, transparent: true }),
    };
    const a = makeArea(base, ALL_BLUEPRINT);
    base.faces.dispose();
    base.edges.dispose();
    a.layer = "blueprint";
    a.decorate = (mesh) => {
      const geometry = new THREE.EdgesGeometry(mesh.geometry, 20);
      const lines = new THREE.LineSegments(geometry, a.edgeMaterial);
      lines.renderOrder = 2;
      lines.raycast = () => {};
      mesh.add(lines);
      return () => {
        mesh.remove(lines);
        geometry.dispose();
      };
    };
    return a;
  }, []);
  useEffect(() => () => disposeArea(area), [area]);

  const pixel = useRef<Record<string, THREE.Group | null>>({});
  const blue = useRef<Record<string, THREE.Group | null>>({});
  const neon = useRef<Record<string, THREE.Group | null>>({});
  const neonMaterials = useMemo(
    () => Object.fromEntries(CAFE_ROLES.map((role) => [
      role,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0, emissive: "#000000", emissiveIntensity: PLUG.body.baseEmissive }),
    ])) as Record<string, THREE.MeshStandardMaterial>,
    [],
  );
  useEffect(() => () => Object.values(neonMaterials).forEach((m) => m.dispose()), [neonMaterials]);
  const tracks = useRef<Record<string, PlugTrack>>({});
  const ring = useRef<THREE.Mesh>(null);
  const anchors = useRef({ head: new THREE.Vector3(), feet: new THREE.Vector3() });

  useFrame(({ camera, size, clock }) => {
    const plug: Plug = { materials: neonMaterials, tracks: tracks.current, slots: plugSlots.current, seconds: clock.elapsedTime };
    placeCharacters(latest.current, tRef.current, { groups: groups.current, pixel: pixel.current, blue: blue.current, neon: neon.current }, plug, ring.current, bubbleRef.current, anchors.current.head, anchors.current.feet, camera, size);
  });

  const isHidden = (role: CafeRole) => groups.current[role]?.visible === false;

  const choose = (role: CafeRole, e: CharacterEvent, opener: CafeMenuOpener) => {
    onSelect(role);
    onCharacterMenu?.({ role, clientX: e.nativeEvent.clientX, clientY: e.nativeEvent.clientY, opener });
  };

  return (
    <group>
      {CAFE_ROLES.map((role) => {
        const c = frame.characters.find((x) => x.role === role)!;
        return (
          <group
            key={role}
            ref={(g) => { groups.current[role] = g; }}
            position={SEATS[role]}
            onClick={(e) => {
              if (isHidden(role)) return;
              e.stopPropagation();
              choose(role, e, "canvas-click");
            }}
            onContextMenu={(e) => {
              if (isHidden(role) || firstHitIsClickable(e.intersections)) return;
              e.stopPropagation();
              choose(role, e, "canvas-right-click");
            }}
            onPointerOver={(e) => {
              if (isHidden(role)) return;
              e.stopPropagation();
              showHoverLabel(hover, CAFE_ROLE_LABELS[role], e.nativeEvent);
            }}
            onPointerMove={(e) => {
              if (isHidden(role)) return;
              showHoverLabel(hover, CAFE_ROLE_LABELS[role], e.nativeEvent);
            }}
            onPointerOut={() => hideHoverLabel(hover)}
          >
            <group ref={(g) => { pixel.current[role] = g; }}><CafeFigure look={looks[role]} /></group>
            <group ref={(g) => { blue.current[role] = g; }} visible={false}>
              <CafeFigure look={looks[role]} blueprint={area} />
            </group>
            <group ref={(g) => { neon.current[role] = g; }} visible={false}>
              <CafeFigure look={looks[role]} material={neonMaterials[role]} />
            </group>
            {c.errored && (
              <mesh position={[0, 1.55, 0]}>
                <boxGeometry args={[0.12, 0.12, 0.12]} />
                <meshBasicMaterial color={cafeReplayColor.error} />
              </mesh>
            )}
            <mesh position={[0, 0.7, 0]} visible={false}>
              <boxGeometry args={[0.7, 1.4, 0.7]} />
              <meshBasicMaterial />
            </mesh>
          </group>
        );
      })}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.38, 0.5, 24]} />
        <meshBasicMaterial color={cafeReplayColor.selected} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function HandoffLines({ latest, tRef, groups, frame }: {
  latest: RefObject<Latest>;
  tRef: Readonly<{ current: number }>;
  groups: RefObject<Record<string, THREE.Group | null>>;
  frame: CafeFrame;
}) {
  const handoff = frame.handoff;
  const holder = useRef<THREE.Group>(null);
  const lines = useRef<HandoffPair[]>([]);
  useEffect(() => {
    const parent = holder.current;
    const h = handoff;
    if (!parent || !h) return;
    const material = new THREE.LineBasicMaterial({ color: cafeReplayColor.handoffLine });
    const made = h.fromRoles.flatMap((from) =>
      h.toRoles.filter((to) => to !== from).map((to) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
        const line = new THREE.Line(geometry, material);
        line.frustumCulled = false;
        line.visible = false;
        line.raycast = () => {};
        parent.add(line);
        return { from, to, line };
      }),
    );
    lines.current = made;
    return () => {
      made.forEach(({ line }) => { parent.remove(line); line.geometry.dispose(); });
      material.dispose();
      lines.current = [];
    };
  }, [handoff]);

  useFrame(() => updateHandoff(latest.current.frame, tRef.current, groups.current, lines.current));

  return <group ref={holder} />;
}

type HandoffPair = { from: CafeRole; to: CafeRole; line: THREE.Line };

function updateHandoff(frame: CafeFrame, t: number, groups: Record<string, THREE.Group | null>, lines: HandoffPair[]) {
  const show = handoffVisible(frame.handoff, t);
  for (const { from, to, line } of lines) {
    line.visible = show;
    if (!show) continue;
    const a = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    [from, to].forEach((role, k) => {
      const g = groups[role];
      const seat = SEATS[role];
      a.setXYZ(k, g ? g.position.x : seat[0], HANDOFF_Y, g ? g.position.z : seat[2]);
    });
    a.needsUpdate = true;
  }
}

const LAND = new THREE.Color(WALL_MAP_LAND_COLOUR);
const PIN = new THREE.Color(replayMapColor.pin);
const FADED = LAND.clone().lerp(PIN, replayMapColor.fadedOpacity);

function WallMap({ pins }: { pins: CafeFrame["pins"] }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(outlineSegments(), 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const land = useMemo(() => {
    const rings = landRings();
    const shapes = rings.map((ring) => new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))));
    return new THREE.ShapeGeometry(shapes).translate(0, 0, rings[0][0][2]);
  }, []);
  useEffect(() => () => land.dispose(), [land]);

  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    pins.forEach((p, i) => {
      const placed = p.x !== null && p.y !== null && p.placement !== "off_map" && p.state !== "hidden";
      if (placed) {
        const [x, y, z] = wallPoint(p.x!, p.y!, WALL_MAP_PIN_LIFT);
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(p.placement === "approximate" ? WALL_MAP_APPROX_SCALE : 1);
      } else {
        dummy.position.set(0, 0, 0);
        dummy.scale.setScalar(0);
      }
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, p.state === "faded" ? FADED : PIN);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [pins]);

  return (
    <group>
      <mesh geometry={land} frustumCulled={false}>
        <meshBasicMaterial color={WALL_MAP_LAND_COLOUR} toneMapped={false} />
      </mesh>
      <lineSegments geometry={geometry} frustumCulled={false}>
        <lineBasicMaterial color={replayMapColor.outline} />
      </lineSegments>
      {pins.length > 0 && (
        <instancedMesh key={pins.length} ref={mesh} args={[undefined, undefined, pins.length]} frustumCulled={false}>
          <circleGeometry args={[WALL_MAP_PIN_RADIUS, 10]} />
          <meshBasicMaterial />
        </instancedMesh>
      )}
    </group>
  );
}

function DoorDriver({ latest, tRef, doorOpenRef, wrapper, reduced }: {
  latest: RefObject<Latest>;
  tRef: Readonly<{ current: number }>;
  doorOpenRef: { current: number };
  wrapper: RefObject<HTMLDivElement | null>;
  reduced: boolean;
}) {
  const shown = useRef<string>(CAFE_DOOR.testClosed);
  useFrame(() => {
    const v = doorOpenness(latest.current.frame.characters, tRef.current, reduced);
    doorOpenRef.current = v;
    const attr = v > 0 ? CAFE_DOOR.testOpen : CAFE_DOOR.testClosed;
    if (attr !== shown.current) {
      shown.current = attr;
      wrapper.current?.setAttribute(CAFE_DOOR.testAttr, attr);
    }
  });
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

export default function CafeReplay({
  frame, tRef, selected, onSelect, showStats, lighting = CAFE_LIGHTING.defaultMode, onToggleLighting, onCharacterMenu, appearanceOverrides,
}: CafeReplayProps) {
  const latest = useRef<Latest>({ frame, selected });
  useLayoutEffect(() => {
    latest.current = { frame, selected };
  }, [frame, selected]);
  const groups = useRef<Record<string, THREE.Group | null>>({});
  const bubbleRef = useRef<HTMLDivElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const hoverLabel = useRef<HTMLDivElement>(null);
  const doorOpen = useRef(0);
  const plugSlots = useRef<Record<string, PlugSlot>>({});
  const labelLayer = useRef<HTMLDivElement>(null);
  const visible = useOnScreen(wrapper);
  useClockAttr(wrapper);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const looks = useMemo(() => looksFor(appearanceOverrides), [appearanceOverrides]);
  const hover = useMemo<Hover>(() => ({ label: hoverLabel, wrapper }), []);
  const onLightSwitchHover = useCallback((point: CafeHoverPoint | null) => {
    if (point) showHoverLabel(hover, CAFE_LIGHTING_TEXT.switchHover, point);
    else hideHoverLabel(hover);
  }, [hover]);
  const background = lighting === "night" ? cafeLightingColor.nightBackground : PIXEL.background;

  return (
    <div
      ref={wrapper}
      {...{ [CAFE_DOOR.testAttr]: CAFE_DOOR.testClosed, [CAFE_LIGHTING.testAttr]: lighting, [CAFE_ART.testAttr]: "pixel" }}
      onContextMenu={(e) => e.preventDefault()}
      role="img"
      aria-label={CAFE_TEXT.canvasLabel}
      data-testid={CAFE_TEST_IDS.canvas}
      style={{ position: "relative", width: "100%", height: "100%", minHeight: 320 }}
    >
      <Canvas
        shadows
        dpr={PIXEL_SCALE}
        frameloop={visible ? "always" : "never"}
        gl={{ antialias: false }}
        camera={{ position: PIXEL_CAMERA.position, fov: PIXEL_CAMERA.fov }}
        style={{ imageRendering: "pixelated" }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; }}
      >
        <color attach="background" args={[background]} />
        <StyleProvider style={PIXEL}>
          <CafeLights style={PIXEL} lighting={lighting} />
          <CafeRoom
            floor={<InstancedFloor style={PIXEL} />}
            doorOpen={doorOpen}
            lighting={lighting}
            onLightSwitch={onToggleLighting}
            onLightSwitchHover={onLightSwitchHover}
          />
          <DoorDriver latest={latest} tRef={tRef} doorOpenRef={doorOpen} wrapper={wrapper} reduced={reduced} />
          <WallMap pins={frame.pins} />
          {frame.board && <MissionBoardLamps board={frame.board} />}
          <Characters
            latest={latest}
            tRef={tRef}
            groups={groups}
            bubbleRef={bubbleRef}
            onSelect={onSelect}
            onCharacterMenu={onCharacterMenu}
            frame={frame}
            looks={looks}
            hover={hover}
            plugSlots={plugSlots}
          />
          <PlugGlows slots={plugSlots} night={lighting === "night"} pixel />
          <PlugLights slots={plugSlots} night={lighting === "night"} />
          <SunGlow style="pixel" night={lighting === "night"} />
          <HandoffLines latest={latest} tRef={tRef} groups={groups} frame={frame} />
        </StyleProvider>
        <BuildingLabelProjector layer={labelLayer} />
        {showStats && <Stats />}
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
      <BuildingLabelLayer layer={labelLayer} look="pixel" />
      <div
        ref={bubbleRef}
        style={{
          ...bubbleStyle,
          border: `2px solid ${frame.bubble?.error ? cafeReplayColor.error : "transparent"}`,
        }}
      >
        {frame.bubble?.text}
      </div>
      <div ref={hoverLabel} data-testid={CAFE_MENU_TEST_IDS.hoverLabel} style={hoverStyle} />
      {showStats && <div data-testid={CAFE_TEST_IDS.stats} style={statsStyle} />}
    </div>
  );
}

function looksFor(overrides: CafeAppearanceOverrides | undefined): Record<CafeRole, CafeCharacterLook> {
  const table = mergeCafeAppearance(CAFE_APPEARANCE, overrides ?? {});
  return Object.fromEntries(
    CAFE_ROLES.map((role) => [role, { role, style: CAFE_CHARACTER_STYLE_PICK, appearance: table[role] }]),
  ) as Record<CafeRole, CafeCharacterLook>;
}

const hoverStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, display: "none", pointerEvents: "none", whiteSpace: "nowrap",
  padding: "2px 8px", background: cafeReplayColor.bubbleBg, color: cafeReplayColor.bubbleInk, borderRadius: 4,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 12, boxShadow: "0 1px 3px #0005",
};
const bubbleStyle: CSSProperties = {
  ...bubbleBoxStyle,
  padding: "4px 10px", background: cafeReplayColor.bubbleBg, color: cafeReplayColor.bubbleInk, borderRadius: 6,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 13, boxShadow: "0 1px 3px #0005",
};
const statsStyle: CSSProperties = {
  position: "absolute", left: 8, bottom: 8, padding: "4px 8px", background: "#000a", color: "#fff",
  fontFamily: "var(--font-geist-mono), monospace", fontSize: 12,
};
