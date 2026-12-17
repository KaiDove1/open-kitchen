"use client";

// The cafe room replaying a mission (step 12, D-041). It only DRAWS a CafeFrame (web/lib/cafe/cafeTimeline.ts does
// the thinking). React re-renders only when `frame` changes (an event was shown). Everything that moves between two
// events (walks, the handoff line, the bubble position, the selection ring) is set in useFrame from tRef, with no
// React render. Loaded by CafeReplayView.tsx with next/dynamic (ssr: false).

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { getArtStyle } from "@/app/styles/artStyles";
import { BlueprintProvider, disposeArea, Figure, Lights, makeArea, StyleProvider } from "@/app/styles/CornerScene";
import type { BlueprintArea } from "@/app/styles/CornerScene";
import { cafeReplayColor, replayMapColor } from "@/lib/theme";
import { CAFE_DOOR, CAFE_ROLES, CAFE_TEST_IDS, CAFE_TEXT } from "@/lib/contracts/cafe";
import type { CafeFrame, CafeReplayProps, CafeRole } from "@/lib/contracts/cafe";
import { isAgentBlueprint } from "@/lib/cafe/blueprint";
import { doorOpenness, handoffVisible, isOutside, walkProgress } from "@/lib/cafe/cafeTimeline";
import { DESKS, MANAGER, WP_DOOR } from "@/lib/cafe/layout";
import type { Vec3 } from "@/lib/cafe/layout";
import { pathLength, pointAlongPath } from "@/lib/cafe/walk";
import type { FloorPoint } from "@/lib/cafe/walk";
import {
  outlineSegments,
  wallPoint,
  WALL_MAP_APPROX_SCALE,
  WALL_MAP_PIN_LIFT,
  WALL_MAP_PIN_RADIUS,
} from "@/lib/cafe/wallMap";
import { CafeRoom } from "./room/CafeRoom";
import { InstancedFloor } from "./InstancedFloor";
import { ALL_BLUEPRINT } from "./Staff";

const PIXEL = getArtStyle("pixel");
const BLUEPRINT = getArtStyle("blueprint");
const BLUEPRINT_OPACITY = 0.45; // same as /cafe
const PIXEL_SCALE = 0.3; // same as /cafe: render at 30% resolution, scaled up with sharp pixels
const HANDOFF_Y = 0.95; // handoff lines run at chest height
const BUBBLE_Y = 1.55;

// ---- Where each character sits and walks (all from layout.ts) ----------------------------------------------------

type Station = { seat: Vec3; path: FloorPoint[]; length: number };
const STATIONS = Object.fromEntries(
  [
    { role: "manager", seat: MANAGER.stand, route: MANAGER.route },
    ...DESKS.map((d) => ({ role: d.role as string, seat: d.seat, route: d.route })),
  ].map(({ role, seat, route }) => {
    const path: FloorPoint[] = [seat, ...route].map(([x, , z]) => ({ x, z }));
    return [role, { seat, path, length: pathLength(path) } satisfies Station];
  }),
) as Record<CafeRole, Station>;

type Latest = { frame: CafeFrame; selected: CafeRole | null };

// ---- Characters --------------------------------------------------------------------------------------------------

type Bodies = {
  groups: Record<string, THREE.Group | null>;
  pixel: Record<string, THREE.Group | null>;
  blue: Record<string, THREE.Group | null>;
};

// Runs every animation frame (called from useFrame; plain function so no React render is involved): puts each
// character where tRef says, switches pixel/blueprint body, moves the selection ring and the HTML bubble.
function placeCharacters(
  { frame, selected }: Latest,
  t: number,
  bodies: Bodies,
  ring: THREE.Mesh | null,
  el: HTMLDivElement | null,
  tmp: THREE.Vector3,
  camera: THREE.Camera,
  size: { width: number; height: number },
) {
  let bubbleAt: THREE.Vector3 | null = null;
  for (const c of frame.characters) {
    const g = bodies.groups[c.role];
    if (!g) continue;
    const station = STATIONS[c.role];
    const p = walkProgress(c.walk, t);
    const outside = isOutside(c.walk, t);
    g.visible = !outside;
    if (c.walk && p > 0) {
      const pt = pointAlongPath(station.path, p * station.length);
      g.position.set(pt.x, 0, pt.z);
      g.rotation.y = pt.heading + (c.walk.direction === "in" ? Math.PI : 0);
    } else {
      g.position.set(station.seat[0], 0, station.seat[2]);
      g.rotation.y = 0;
    }
    // Pixel body at the desk, blueprint body while busy or still walking back (CAFE_VIEW 4).
    const blueprint = isAgentBlueprint(c.state, p === 0) || p > 0;
    const px = bodies.pixel[c.role];
    const bp = bodies.blue[c.role];
    if (px) px.visible = !blueprint;
    if (bp) bp.visible = blueprint;
    if (frame.bubble?.role === c.role) {
      // Outside the door the bubble is the ticker: it stays at the door.
      bubbleAt = outside ? tmp.set(WP_DOOR[0], BUBBLE_Y, WP_DOOR[2]) : tmp.set(g.position.x, BUBBLE_Y, g.position.z);
    }
  }
  const sel = selected ? bodies.groups[selected] : null;
  if (ring) {
    ring.visible = !!sel && sel.visible;
    if (sel) ring.position.set(sel.position.x, 0.03, sel.position.z);
  }
  if (!el) return;
  if (!bubbleAt) {
    el.style.opacity = "0";
    return;
  }
  bubbleAt.project(camera);
  el.style.transform = `translate(${((bubbleAt.x + 1) / 2) * size.width}px, ${((1 - bubbleAt.y) / 2) * size.height}px) translate(-50%, -100%)`;
  el.style.opacity = "1";
}

function Characters({ latest, tRef, groups, bubbleRef, onSelect, frame }: {
  latest: RefObject<Latest>;
  tRef: Readonly<{ current: number }>;
  groups: RefObject<Record<string, THREE.Group | null>>;
  bubbleRef: RefObject<HTMLDivElement | null>;
  onSelect: (role: CafeRole) => void;
  frame: CafeFrame;
}) {
  // One shared blueprint look for every busy character: see-through blue faces plus white edge lines, drawn as
  // blueprint only (no hidden pixel copy), and never casting a shadow.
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
  const ring = useRef<THREE.Mesh>(null);
  const tmp = useRef(new THREE.Vector3());

  useFrame(({ camera, size }) => {
    placeCharacters(latest.current, tRef.current, { groups: groups.current, pixel: pixel.current, blue: blue.current }, ring.current, bubbleRef.current, tmp.current, camera, size);
  });

  return (
    <group>
      {CAFE_ROLES.map((role) => {
        // The `!` is safe: every frame holds one character for each of the 10 CAFE_ROLES.
        const c = frame.characters.find((x) => x.role === role)!;
        return (
          <group
            key={role}
            ref={(g) => { groups.current[role] = g; }}
            position={STATIONS[role].seat}
            onClick={(e) => {
              e.stopPropagation();
              if (groups.current[role]?.visible === false) return; // outside the door: hidden, so not selectable
              onSelect(role);
            }}
          >
            <group ref={(g) => { pixel.current[role] = g; }}><Figure /></group>
            <group ref={(g) => { blue.current[role] = g; }} visible={false}>
              <BlueprintProvider area={area}><Figure /></BlueprintProvider>
            </group>
            {c.errored && (
              <mesh position={[0, 1.55, 0]}>
                <boxGeometry args={[0.12, 0.12, 0.12]} />
                <meshBasicMaterial color={cafeReplayColor.error} />
              </mesh>
            )}
            {/* Invisible, so it costs no draw call, but a bigger target for the click. */}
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

// ---- Handoff lines -----------------------------------------------------------------------------------------------

// One plain three.js Line per sender-receiver pair, at chest height, while handoffVisible. An end that is away is
// drawn to the door.
function HandoffLines({ latest, tRef, groups, frame }: {
  latest: RefObject<Latest>;
  tRef: Readonly<{ current: number }>;
  groups: RefObject<Record<string, THREE.Group | null>>;
  frame: CafeFrame;
}) {
  const handoff = frame.handoff; // the same object until a newer handoff event is shown
  const holder = useRef<THREE.Group>(null);
  const lines = useRef<HandoffPair[]>([]);
  // One line per pair, rebuilt only when the newest handoff event changes.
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
      const away = frame.characters.find((c) => c.role === role)?.state === "away";
      const g = groups[role];
      a.setXYZ(k, away || !g ? WP_DOOR[0] : g.position.x, HANDOFF_Y, away || !g ? WP_DOOR[2] : g.position.z);
    });
    a.needsUpdate = true;
  }
}

// ---- Wall map ----------------------------------------------------------------------------------------------------

const LAND = new THREE.Color(replayMapColor.land);
const PIN = new THREE.Color(replayMapColor.pin);
const FADED = LAND.clone().lerp(PIN, replayMapColor.fadedOpacity); // a faded pin mixes towards the land colour

// The outline is one LineSegments; the pins are one InstancedMesh (hidden and off-map pins have scale 0; an
// approximate pin is drawn smaller). Both change only when `pins` changes.
function WallMap({ pins }: { pins: CafeFrame["pins"] }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(outlineSegments(), 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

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

// ---- Front door --------------------------------------------------------------------------------------------------

// Every animation frame: works out how open the door is, hands it to CafeRoom through the ref, and rewrites the
// wrapper's data-door attribute only when it flips between shut and open. No React render.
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

// ---- Stats (same text as /cafe?stats) ----------------------------------------------------------------------------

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

// ---- The component -----------------------------------------------------------------------------------------------

// `speed` is in CafeReplayProps (the contract) but not read here: walk lengths are baked into the frames at build time
// (buildCafeTimeline), and a new speed only forces that rebuild upstream in CafeReplayView.
export default function CafeReplay({ frame, tRef, selected, onSelect, showStats }: CafeReplayProps) {
  const latest = useRef<Latest>({ frame, selected });
  useLayoutEffect(() => {
    latest.current = { frame, selected };
  }, [frame, selected]);
  const groups = useRef<Record<string, THREE.Group | null>>({});
  const bubbleRef = useRef<HTMLDivElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const doorOpen = useRef(0); // 0 shut .. 1 open: written by DoorDriver, read by CafeRoom (both in useFrame)
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches); // read once

  return (
    <div
      ref={wrapper}
      {...{ [CAFE_DOOR.testAttr]: CAFE_DOOR.testClosed }}
      role="img"
      aria-label={CAFE_TEXT.canvasLabel}
      data-testid={CAFE_TEST_IDS.canvas}
      style={{ position: "relative", width: "100%", height: "100%", minHeight: 320 }}
    >
      <Canvas
        shadows
        dpr={PIXEL_SCALE}
        gl={{ antialias: false }}
        camera={{ position: [9, 9, 11], fov: 30 }}
        style={{ imageRendering: "pixelated" }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; }}
      >
        <color attach="background" args={[PIXEL.background]} />
        <StyleProvider style={PIXEL}>
          <Lights />
          <CafeRoom floor={<InstancedFloor style={PIXEL} />} doorOpen={doorOpen} />
          <DoorDriver latest={latest} tRef={tRef} doorOpenRef={doorOpen} wrapper={wrapper} reduced={reduced} />
          <WallMap pins={frame.pins} />
          <Characters latest={latest} tRef={tRef} groups={groups} bubbleRef={bubbleRef} onSelect={onSelect} frame={frame} />
          <HandoffLines latest={latest} tRef={tRef} groups={groups} frame={frame} />
        </StyleProvider>
        {showStats && <Stats />}
        {/* Same fixed three-quarter view as /cafe. */}
        <OrbitControls
          target={[-0.5, 0.8, -0.3]}
          enablePan={false}
          minDistance={13}
          maxDistance={20}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={1.15}
          minAzimuthAngle={0.5}
          maxAzimuthAngle={0.9}
        />
      </Canvas>
      {/* Plain HTML over the canvas, so text stays crisp. Text only, never HTML from the data. */}
      <div
        ref={bubbleRef}
        style={{
          ...bubbleStyle,
          border: `2px solid ${frame.bubble?.error ? cafeReplayColor.error : "transparent"}`,
        }}
      >
        {frame.bubble?.text}
      </div>
      {showStats && <div data-testid={CAFE_TEST_IDS.stats} style={statsStyle} />}
    </div>
  );
}

const bubbleStyle: CSSProperties = {
  position: "absolute", top: 0, left: 0, pointerEvents: "none", opacity: 0, whiteSpace: "nowrap",
  maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis",
  padding: "4px 10px", background: cafeReplayColor.bubbleBg, color: cafeReplayColor.bubbleInk, borderRadius: 6,
  fontFamily: "var(--font-geist-sans), sans-serif", fontSize: 13, boxShadow: "0 1px 3px #0005",
};
const statsStyle: CSSProperties = {
  position: "absolute", left: 8, bottom: 8, padding: "4px 8px", background: "#000a", color: "#fff",
  fontFamily: "var(--font-geist-mono), monospace", fontSize: 12,
};
