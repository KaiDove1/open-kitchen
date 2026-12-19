"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DESKS, MANAGER } from "@/lib/cafe/layout";
import type { CharacterState } from "@/lib/cafe/characterState";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";
import { agentSway, STILL } from "@/lib/cafe/idleMotion";
import { lineFrame, type LineAgentFrame } from "@/lib/cafe/lineTimeline";
import { plugBuilding, PLUG, trackPlug, type PlugSlot, type PlugTrack } from "@/lib/cafe/plugGlow";
import { NEON_COLOURS } from "../neonColours";
import type { FloorPoint } from "@/lib/cafe/walk";
import { CAFE_LINE_TINT, type CafeLineTint } from "@/lib/contracts/cafeLook";
import { agentGeometryFor, applyAgentTint, type AgentGeometry } from "./agentGeometry";
import { PlugGlows, type PlugSlots } from "../PlugGlows";
import { dotColours, dotTexture, softDiscTexture } from "./lineGeometry";

const DAY = LINE_STYLE.day;
const NIGHT = LINE_STYLE.night;
const WHITE = new THREE.Color(LINE_STYLE.agent.base);
const COLOUR_ACCENT = new THREE.Color(LINE_STYLE.accent);
const COLOUR_NIGHT_ACCENT = new THREE.Color(NIGHT.accent);
const COLOUR_NIGHT_DOT = new THREE.Color(NIGHT.dot);
const EDGE_DARKEN = 0.45;
const PLUGGED_DOT_SCALE = 1.4;

export type AgentLive = { role: string; node: number; object: THREE.Object3D | null; state: CharacterState; walking: boolean };
export type AgentRegistry = MutableRefObject<Record<string, AgentLive>>;

export type AgentSpec = { role: string; node: number; path: FloorPoint[]; standing: boolean };

export type AgentDrive = (spec: AgentSpec, seconds: number) => LineAgentFrame;

export type AgentPick = {
  role: string;
  clientX: number;
  clientY: number;
  kind: "click" | "context";
};

export const AGENT_SPECS: AgentSpec[] = [
  { role: "manager", node: 1, path: [MANAGER.stand, ...MANAGER.route].map((p) => ({ x: p[0], z: p[2] })), standing: true },
  ...DESKS.map((d, i) => ({
    role: d.role,
    node: i + 2,
    path: [d.seat, ...d.route].map((p) => ({ x: p[0], z: p[2] })),
    standing: false,
  })),
];

const SHADOW = LINE_STYLE.depth.agentShadow;
const HIT_BOX: [number, number, number] = [0.7, 1.8, 0.7];

const ellipse = (() => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.3));
  }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  return g;
})();

function dashed(colour: string, size: number, gap: number) {
  return new THREE.LineDashedMaterial({ color: colour, dashSize: size, gapSize: gap });
}

type Parts = {
  solid: THREE.MeshBasicMaterial;
  plug: THREE.MeshBasicMaterial;
  halo: THREE.MeshBasicMaterial;
  edge: THREE.LineBasicMaterial;
  points: THREE.PointsMaterial;
  ring: THREE.LineDashedMaterial;
};

function register(registry: AgentRegistry, role: string, live: AgentLive) {
  registry.current[role] = live;
}

function stepAgent(a: {
  spec: AgentSpec;
  group: THREE.Group;
  parts: Parts;
  haloMesh: THREE.Mesh;
  plugMesh: THREE.Mesh;
  ringLine: THREE.LineLoop;
  registry: AgentRegistry;
  slots: PlugSlots;
  track: PlugTrack;
  seconds: number;
  speed: number;
  mode: LineMode;
  hovered: boolean;
  reduced: boolean;
  drive?: AgentDrive;
}) {
  const { spec, group, parts, haloMesh, plugMesh, ringLine, registry, slots, track, seconds, mode, hovered, reduced } = a;
  const frame = a.drive ? a.drive(spec, seconds) : lineFrame(spec.role, seconds * a.speed, spec.path);
  group.position.set(frame.point.x, 0, frame.point.z);
  group.rotation.y = frame.point.heading;
  const sway = reduced ? STILL : agentSway(frame.state, frame.walking, seconds, spec.node * 1.7);
  group.position.y = sway.lift;
  group.rotation.x = sway.nod;
  group.rotation.z = sway.roll;
  const live = registry.current[spec.role];
  if (live) {
    live.state = frame.state;
    live.walking = frame.walking;
  }
  const plugged = plugBuilding(frame.state, frame.walking, frame.destination);
  const pulse = trackPlug(track, plugged, seconds);
  slots.current[spec.role] = { building: plugged, x: frame.point.x, z: frame.point.z, pulse } satisfies PlugSlot;
  const working = frame.state === "working" || (frame.state === "away" && !frame.walking);
  const glow = working ? 0.4 + 0.06 * Math.sin(seconds * 2.2) : hovered ? 0.2 : 0;
  const night = mode === "night";
  if (plugged) {
    parts.plug.color.copy(NEON_COLOURS[plugged]).lerp(WHITE, PLUG.linePulseFlash * pulse);
    parts.halo.color.copy(NEON_COLOURS[plugged]);
    parts.edge.color.copy(NEON_COLOURS[plugged]).multiplyScalar(EDGE_DARKEN);
    parts.points.color.copy(NEON_COLOURS[plugged]).lerp(WHITE, PLUG.linePulseFlash * pulse);
    parts.points.size = NIGHT.agentDotSize * PLUGGED_DOT_SCALE;
  } else {
    parts.solid.color.copy(WHITE).lerp(COLOUR_ACCENT, glow);
    parts.halo.color.copy(COLOUR_ACCENT);
    parts.edge.color.set(working || hovered ? LINE_STYLE.accent : DAY.edgeStrong);
    parts.points.color.copy(COLOUR_NIGHT_DOT).lerp(COLOUR_NIGHT_ACCENT, working ? 0.85 : hovered ? 0.6 : 0);
    parts.points.size = NIGHT.agentDotSize;
  }
  parts.solid.visible = !night && !plugged;
  plugMesh.visible = !!plugged && !night;
  haloMesh.visible = working && !night;
  parts.ring.color.set(night ? NIGHT.accent : LINE_STYLE.accent);
  ringLine.visible = frame.walking;
  ringLine.scale.set(1.5 + 0.12 * Math.sin(seconds * 4), 1, 1.3);
}

type Props = {
  mode: LineMode;
  hovered: string | null;
  onHover: (id: string | null) => void;
  registry: AgentRegistry;
  speed?: number;
  drive?: AgentDrive;
  selected?: string | null;
  onPick?: (pick: AgentPick) => void;
  onMove?: (role: string, clientX: number, clientY: number) => void;
  tint?: CafeLineTint;
};

export function LineAgents({ mode, hovered, onHover, registry, speed = 1, drive, selected, onPick, onMove, tint = CAFE_LINE_TINT.defaultMode }: Props) {
  const slots = useRef<Record<string, PlugSlot>>({});
  const geometries = useMemo(() => Object.fromEntries(AGENT_SPECS.map((s) => [s.role, agentGeometryFor(s.role, s.standing)])) as Record<string, AgentGeometry>, []);
  useLayoutEffect(() => {
    for (const g of Object.values(geometries)) applyAgentTint(g, tint);
  }, [geometries, tint]);
  const texture = useMemo(() => dotTexture(), []);
  const faceMaterial = useMemo(() => new THREE.LineBasicMaterial({ color: DAY.face }), []);
  useEffect(() => () => {
    faceMaterial.dispose();
    texture.dispose();
  }, [texture, faceMaterial]);

  return (
    <group>
      {AGENT_SPECS.map((spec) => (
        <Agent
          key={spec.role}
          spec={spec}
          geometry={geometries[spec.role]}
          faceMaterial={faceMaterial}
          texture={texture}
          mode={mode}
          hovered={hovered === `agent:${spec.role}` || selected === spec.role}
          onHover={onHover}
          registry={registry}
          slots={slots}
          speed={speed}
          drive={drive}
          onPick={onPick}
          onMove={onMove}
        />
      ))}
      {!drive && <Route mode={mode} />}
      <AgentShadows registry={registry} visible={mode === "day"} />
      <PlugGlows slots={slots} night={mode === "night"} />
    </group>
  );
}

function placeShadows(mesh: THREE.InstancedMesh, matrix: THREE.Matrix4, registry: AgentRegistry) {
  AGENT_SPECS.forEach((spec, i) => {
    const object = registry.current[spec.role]?.object;
    if (object) matrix.makeScale(SHADOW.scale, 1, SHADOW.scale).setPosition(object.position.x, SHADOW.y, object.position.z);
    else matrix.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

function AgentShadows({ registry, visible }: { registry: AgentRegistry; visible: boolean }) {
  const texture = useMemo(() => softDiscTexture(), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({
      color: "#000000", map: texture, transparent: true, opacity: SHADOW.opacity, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), AGENT_SPECS.length);
    m.frustumCulled = false;
    m.renderOrder = 1;
    m.raycast = () => null;
    return m;
  }, [plane, texture]);
  useEffect(() => () => {
    (mesh.material as THREE.Material).dispose();
    mesh.dispose();
    plane.dispose();
    texture.dispose();
  }, [mesh, plane, texture]);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => placeShadows(mesh, matrix, registry));
  return <primitive object={mesh} visible={visible} />;
}

function Agent({
  spec, geometry, faceMaterial, texture, mode, hovered, onHover, registry, slots, speed, drive, onPick, onMove,
}: {
  spec: AgentSpec;
  geometry: AgentGeometry;
  faceMaterial: THREE.LineBasicMaterial;
  texture: THREE.Texture;
  mode: LineMode;
  hovered: boolean;
  onHover: Props["onHover"];
  registry: AgentRegistry;
  slots: PlugSlots;
  speed: number;
  drive?: AgentDrive;
  onPick?: (pick: AgentPick) => void;
  onMove?: (role: string, clientX: number, clientY: number) => void;
}) {
  const parts = useMemo(() => {
    const dots = new THREE.BufferGeometry();
    dots.setAttribute("position", new THREE.BufferAttribute(geometry.dots.positions, 3));
    dots.setAttribute("color", new THREE.BufferAttribute(dotColours(geometry.dots.shades, "#ffffff"), 3));
    return {
      dots,
      solid: new THREE.MeshBasicMaterial({ vertexColors: true }),
      plug: new THREE.MeshBasicMaterial(),
      halo: new THREE.MeshBasicMaterial({ color: LINE_STYLE.accent, side: THREE.BackSide }),
      edge: new THREE.LineBasicMaterial({ color: DAY.edgeStrong }),
      points: new THREE.PointsMaterial({
        vertexColors: true, size: NIGHT.agentDotSize, sizeAttenuation: false, map: texture, alphaTest: 0.3, transparent: true, depthWrite: false,
      }),
      ring: dashed(LINE_STYLE.accent, 0.1, 0.08),
    };
  }, [geometry, texture]);
  useEffect(() => () => {
    parts.dots.dispose();
    parts.solid.dispose();
    parts.plug.dispose();
    parts.halo.dispose();
    parts.edge.dispose();
    parts.points.dispose();
    parts.ring.dispose();
  }, [parts]);

  const ringLine = useMemo(() => {
    const line = new THREE.LineLoop(ellipse, parts.ring);
    line.computeLineDistances();
    line.visible = false;
    line.rotation.y = Math.PI / 2;
    line.position.y = 0.04;
    return line;
  }, [parts]);

  const haloMesh = useMemo(() => {
    const [cx, cy, cz] = geometry.centre;
    const k = LINE_STYLE.agent.halo.scale;
    const mesh = new THREE.Mesh(geometry.solid, parts.halo);
    mesh.scale.setScalar(k);
    mesh.position.set(cx * (1 - k), cy * (1 - k), cz * (1 - k));
    mesh.visible = false;
    mesh.raycast = () => null;
    return mesh;
  }, [geometry, parts]);

  const plugMesh = useMemo(() => {
    const mesh = new THREE.Mesh(geometry.solid, parts.plug);
    mesh.visible = false;
    mesh.raycast = () => null;
    return mesh;
  }, [geometry, parts]);

  const group = useMemo(() => new THREE.Group(), []);
  useEffect(() => {
    register(registry, spec.role, { role: spec.role, node: spec.node, object: group, state: "idle", walking: false });
  }, [registry, spec, group]);

  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const track = useMemo<PlugTrack>(() => ({ building: null, since: 0 }), []);
  useFrame(({ clock }) => {
    stepAgent({ spec, group, parts, haloMesh, plugMesh, ringLine, registry, slots, track, seconds: clock.elapsedTime, speed, mode, hovered, reduced, drive });
  });

  useEffect(() => {
    group.add(ringLine, haloMesh, plugMesh);
    return () => {
      group.remove(ringLine, haloMesh, plugMesh);
    };
  }, [group, ringLine, haloMesh, plugMesh]);

  const day = mode === "day";
  return (
    <primitive object={group}>
      <mesh geometry={geometry.solid} material={parts.solid} raycast={() => null} />
      <mesh
        position={[0, HIT_BOX[1] / 2, 0]}
        onPointerOver={(e: { stopPropagation: () => void }) => {
          e.stopPropagation();
          onHover(`agent:${spec.role}`);
        }}
        onPointerMove={(e: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
          e.stopPropagation();
          onMove?.(spec.role, e.nativeEvent.clientX, e.nativeEvent.clientY);
        }}
        onPointerOut={() => onHover(null)}
        onClick={(e: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
          if (!onPick) return;
          e.stopPropagation();
          onPick({ role: spec.role, clientX: e.nativeEvent.clientX, clientY: e.nativeEvent.clientY, kind: "click" });
        }}
        onContextMenu={(e: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
          if (!onPick) return;
          e.stopPropagation();
          onPick({
            role: spec.role,
            clientX: e.nativeEvent.clientX,
            clientY: e.nativeEvent.clientY,
            kind: "context",
          });
        }}
      >
        <boxGeometry args={HIT_BOX} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <lineSegments visible={day} geometry={geometry.edges} material={parts.edge} />
      <lineSegments visible={day} geometry={geometry.face} material={faceMaterial} />
      <points visible={!day} geometry={parts.dots} material={parts.points} />
    </primitive>
  );
}

function Route({ mode }: { mode: LineMode }) {
  const scout = AGENT_SPECS.find((s) => s.role === "scout_2")!;
  const line = useMemo(() => {
    const pts = scout.path.map((p) => new THREE.Vector3(p.x, LINE_STYLE.routeY, p.z));
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = dashed(LINE_STYLE.accent, LINE_STYLE.dashSize, LINE_STYLE.gapSize);
    const l = new THREE.Line(g, m);
    l.computeLineDistances();
    return l;
  }, [scout]);
  useEffect(() => () => {
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
  }, [line]);
  useFrame(() => {
    const m = line.material as THREE.LineDashedMaterial;
    m.color.set(mode === "night" ? NIGHT.accent : LINE_STYLE.accent);
  });
  return <primitive object={line} />;
}
