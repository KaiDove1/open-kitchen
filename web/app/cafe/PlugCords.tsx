"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { TOOL_BUILDING_SITES } from "@/lib/cafe/layout";
import { cordControl, cordEnds, cordLength, stepCord, type CordEnds, type CordPoint, type CordState } from "@/lib/cafe/plugCord";
import { PLUG, type PlugSlot } from "@/lib/cafe/plugGlow";
import { CAFE_ROLES, type CafeBuildingId, type CafePoint } from "@/lib/contracts/cafe";
import { NEON_COLOURS } from "./neonColours";
import type { PlugSlots } from "./PlugGlows";

const MAX = CAFE_ROLES.length;
const WHITE = new THREE.Color("#ffffff");

const VERTEX = `
attribute vec3 iStart;
attribute vec3 iControl;
attribute vec3 iEnd;
attribute vec3 iColour;
attribute vec3 iState;
uniform float uRadius;
varying vec3 vRadial;
varying vec3 vWorld;
varying vec3 vColour;
varying float vAlong;
varying float vFlash;
varying float vEnd;
void main() {
  float u = position.x * iState.x;
  float k = 1.0 - u;
  vec3 p = k * k * iStart + 2.0 * k * u * iControl + u * u * iEnd;
  vec3 tangent = normalize(2.0 * k * (iControl - iStart) + 2.0 * u * (iEnd - iControl));
  vec3 side = cross(tangent, vec3(0.0, 1.0, 0.0));
  side = length(side) < 0.001 ? vec3(1.0, 0.0, 0.0) : normalize(side);
  vec3 up = cross(side, tangent);
  vec3 radial = side * position.y + up * position.z;
  vec3 world = p + radial * uRadius;
  vRadial = radial;
  vWorld = world;
  vColour = iColour;
  vAlong = u * iState.z;
  vFlash = iState.y;
  vEnd = position.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = `
uniform float uTime;
uniform float uSpeed;
uniform float uDash;
uniform float uBase;
uniform float uRim;
uniform float uSteady;
uniform float uGain;
uniform float uPeak;
uniform float uCore;
uniform float uMoving;
varying vec3 vRadial;
varying vec3 vWorld;
varying vec3 vColour;
varying float vAlong;
varying float vFlash;
varying float vEnd;
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float edge = pow(1.0 - abs(dot(normalize(vRadial), view)), 1.4);
  float phase = fract((vAlong - uTime * uSpeed) / uDash);
  float dash = smoothstep(0.15, 0.85, phase) * (1.0 - smoothstep(0.9, 1.0, phase));
  float flow = mix(uSteady, dash, uMoving);
  float ends = smoothstep(0.0, 0.04, vEnd) * (1.0 - smoothstep(0.96, 1.0, vEnd));
  float alpha = (uBase + edge * uRim) * mix(0.35, 1.0, ends);
  vec3 colour = min(vColour * (uGain + flow * uPeak + (1.0 - edge) * uCore + vFlash * 0.6), vec3(1.0));
  gl_FragColor = vec4(colour, clamp(alpha, 0.0, 1.0));
  #include <colorspace_fragment>
}
`;

function cordGeometry() {
  const { segments, sides } = PLUG.cord;
  const geometry = new THREE.InstancedBufferGeometry();
  const positions: number[] = [];
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2;
      positions.push(i / segments, Math.cos(angle), Math.sin(angle));
    }
  }
  const index: number[] = [];
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const dynamic = (name: string) => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const attributes = ["iStart", "iControl", "iEnd", "iColour", "iState"].map(dynamic);
  geometry.instanceCount = 0;
  return { geometry, attributes };
}

type Live = CordState & {
  ends: CordEnds;
  control: CordPoint;
  dock: CordPoint;
  facing: number;
  flash: number;
  seenBuilding: CafeBuildingId | null;
  seenX: number;
  seenZ: number;
};

function freshLive(): Live {
  return {
    building: null,
    extend: 0,
    ends: { start: [0, 0, 0], end: [0, 0, 0] },
    control: [0, 0, 0],
    dock: [0, 0, 0],
    facing: 0,
    flash: 0,
    seenBuilding: null,
    seenX: NaN,
    seenZ: NaN,
  };
}

function lookUpDock(live: Live, building: CafeBuildingId, role: string, x: number, z: number) {
  const site = TOOL_BUILDING_SITES[building];
  const dock = (site.docks as Record<string, CafePoint | undefined> | undefined)?.[role];
  live.dock[0] = dock ? dock[0] : x;
  live.dock[1] = dock ? dock[1] : 0;
  live.dock[2] = dock ? dock[2] : z;
  live.facing = site.facing;
}

type Update = {
  mesh: THREE.Mesh;
  built: ReturnType<typeof cordGeometry>;
  material: THREE.ShaderMaterial;
  lives: Record<string, Live>;
  slots: Record<string, PlugSlot>;
  seconds: number;
  elapsed: number;
  night: boolean;
  pixel: boolean;
  reduced: boolean;
};

function updateCords({ mesh, built, material, lives, slots, seconds, elapsed, night, pixel, reduced }: Update) {
  const [starts, controls, endings, colours, states] = built.attributes;
  let count = 0;
  for (const role of CAFE_ROLES) {
    const slot = slots[role];
    const live = (lives[role] ??= freshLive());
    const building = slot?.building ?? null;
    stepCord(live, building, seconds, reduced);
    if (slot && building) {
      if (live.seenBuilding !== building) lookUpDock(live, building, role, slot.x, slot.z);
      if (live.seenBuilding !== building || live.seenX !== slot.x || live.seenZ !== slot.z) {
        cordEnds(live.dock, live.facing, slot, live.ends);
        cordControl(live.ends, live.facing, live.control);
        live.seenBuilding = building;
        live.seenX = slot.x;
        live.seenZ = slot.z;
      }
      live.flash = slot.pulse;
    }
    if (live.extend <= 0 || !live.building) continue;
    if (count >= MAX) break;
    const i = count++;
    starts.setXYZ(i, live.ends.start[0], live.ends.start[1], live.ends.start[2]);
    controls.setXYZ(i, live.control[0], live.control[1], live.control[2]);
    endings.setXYZ(i, live.ends.end[0], live.ends.end[1], live.ends.end[2]);
    const colour = NEON_COLOURS[live.building] ?? WHITE;
    colours.setXYZ(i, colour.r, colour.g, colour.b);
    states.setXYZ(i, live.extend, building ? live.flash : 0, cordLength(live.ends.start, live.control, live.ends.end));
  }
  mesh.visible = count > 0;
  built.geometry.instanceCount = count;
  if (count === 0) return;
  for (const attribute of built.attributes) attribute.needsUpdate = true;
  const tuning = night ? PLUG.cord.night : PLUG.cord.day;
  const u = material.uniforms;
  u.uTime.value = reduced ? 0 : elapsed;
  u.uBase.value = tuning.base;
  u.uRim.value = tuning.rim;
  u.uGain.value = tuning.gain;
  u.uPeak.value = tuning.peak;
  u.uCore.value = tuning.core;
  u.uRadius.value = pixel ? PLUG.cord.pixelRadius : PLUG.cord.radius;
}

export function PlugCords({ slots, night, pixel }: { slots: PlugSlots; night: boolean; pixel: boolean }) {
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const lives = useMemo<Record<string, Live>>(() => ({}), []);
  const built = useMemo(() => cordGeometry(), []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uRadius: { value: PLUG.cord.radius },
      uTime: { value: 0 },
      uSpeed: { value: PLUG.cord.flowSpeed },
      uDash: { value: PLUG.cord.dashLength },
      uBase: { value: 0 },
      uRim: { value: 0 },
      uSteady: { value: PLUG.cord.steady },
      uGain: { value: 0 },
      uPeak: { value: 0 },
      uCore: { value: 0 },
      uMoving: { value: reduced ? 0 : 1 },
    },
  }), [reduced]);
  const mesh = useMemo(() => {
    const m = new THREE.Mesh(built.geometry, material);
    m.frustumCulled = false;
    m.renderOrder = 4;
    m.visible = false;
    m.raycast = () => null;
    return m;
  }, [built, material]);
  useEffect(() => () => {
    built.geometry.dispose();
    material.dispose();
  }, [built, material]);

  useFrame(({ clock }, delta) => updateCords({ mesh, built, material, lives, slots: slots.current, seconds: Math.min(delta, 0.1), elapsed: clock.elapsedTime, night, pixel, reduced }));

  return <primitive object={mesh} />;
}
