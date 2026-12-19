"use client";

import { useEffect, useMemo, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PLUG, type PlugSlot } from "@/lib/cafe/plugGlow";
import { CAFE_ROLES } from "@/lib/contracts/cafe";
import { glowTexture } from "./glowTexture";
import { NEON_COLOURS } from "./neonColours";
import { PlugCords } from "./PlugCords";

export type PlugSlots = MutableRefObject<Record<string, PlugSlot>>;

const MAX = CAFE_ROLES.length;
const WHITE = new THREE.Color("#ffffff");

function glowMesh(geometry: THREE.BufferGeometry, texture: THREE.Texture, order: number) {
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.raycast = () => null;
  for (let i = 0; i < MAX; i++) mesh.setColorAt(i, WHITE);
  return mesh;
}

type Scratch = {
  matrix: THREE.Matrix4;
  colour: THREE.Color;
  quaternion: THREE.Quaternion;
  position: THREE.Vector3;
  scale: THREE.Vector3;
};

const UP = new THREE.Vector3(0, 1, 0);

function updateGlows(
  pool: THREE.InstancedMesh,
  aura: THREE.InstancedMesh,
  slots: Record<string, PlugSlot>,
  { matrix, colour, quaternion, position, scale }: Scratch,
  camera: THREE.Camera,
  seconds: number,
  night: boolean,
) {
  const blending = night ? THREE.AdditiveBlending : THREE.NormalBlending;
  const poolMaterial = pool.material as THREE.MeshBasicMaterial;
  const auraMaterial = aura.material as THREE.MeshBasicMaterial;
  poolMaterial.blending = blending;
  auraMaterial.blending = blending;
  poolMaterial.opacity = (night ? PLUG.pool.nightOpacity : PLUG.pool.dayOpacity) * PLUG.cord.glowKeep;
  auraMaterial.opacity = (night ? PLUG.aura.nightOpacity : PLUG.aura.dayOpacity) * PLUG.cord.glowKeep;
  const breath = 1 + PLUG.breath.amount * Math.sin(seconds * PLUG.breath.rate);
  const list = Object.values(slots);
  for (let i = 0; i < MAX; i++) {
    const slot = list[i];
    const on = !!slot && !!slot.building;
    if (!on) {
      matrix.makeScale(0, 0, 0);
      pool.setMatrixAt(i, matrix);
      aura.setMatrixAt(i, matrix);
      continue;
    }
    const k = (1 + PLUG.pulseGrow * slot.pulse) * breath;
    colour.copy(NEON_COLOURS[slot.building!]).lerp(WHITE, PLUG.pulseWhite * slot.pulse);
    pool.setColorAt(i, colour);
    aura.setColorAt(i, colour);
    position.set(slot.x, PLUG.pool.y, slot.z);
    scale.set(PLUG.pool.size * k, 1, PLUG.pool.size * k);
    matrix.compose(position, quaternion.identity(), scale);
    pool.setMatrixAt(i, matrix);
    const dx = camera.position.x - slot.x;
    const dz = camera.position.z - slot.z;
    const length = Math.hypot(dx, dz) || 1;
    position.set(slot.x - (dx / length) * PLUG.aura.back, PLUG.aura.centreY, slot.z - (dz / length) * PLUG.aura.back);
    quaternion.setFromAxisAngle(UP, Math.atan2(dx, dz));
    scale.set(PLUG.aura.width * k, PLUG.aura.height * k, 1);
    matrix.compose(position, quaternion, scale);
    aura.setMatrixAt(i, matrix);
  }
  const any = list.some((slot) => slot.building);
  for (const mesh of [pool, aura]) {
    mesh.visible = any;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

export function PlugGlows({ slots, night, pixel = false }: { slots: PlugSlots; night: boolean; pixel?: boolean }) {
  const texture = useMemo(() => glowTexture(), []);
  const flat = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const upright = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const pool = useMemo(() => glowMesh(flat, texture, 3), [flat, texture]);
  const aura = useMemo(() => glowMesh(upright, texture, 2), [upright, texture]);
  useEffect(() => () => {
    (pool.material as THREE.Material).dispose();
    (aura.material as THREE.Material).dispose();
    pool.dispose();
    aura.dispose();
    flat.dispose();
    upright.dispose();
  }, [pool, aura, flat, upright]);

  const scratch = useMemo(() => ({
    matrix: new THREE.Matrix4(),
    colour: new THREE.Color(),
    quaternion: new THREE.Quaternion(),
    position: new THREE.Vector3(),
    scale: new THREE.Vector3(),
  }), []);

  useFrame(({ camera, clock }) => updateGlows(pool, aura, slots.current, scratch, camera, clock.elapsedTime, night));

  return (
    <>
      <primitive object={pool} />
      <primitive object={aura} />
      <PlugCords slots={slots} night={night} pixel={pixel} />
    </>
  );
}
