"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WEATHER_SUN } from "@/lib/cafe/layout";
import { SUN_GLOW } from "@/lib/cafe/sunGlow";
import { glowTexture } from "./glowTexture";

type Material = THREE.MeshBasicMaterial;

const toColours = (mode: { disc: string; glow: string }) => ({ disc: new THREE.Color(mode.disc), glow: new THREE.Color(mode.glow) });
const DAY = toColours(SUN_GLOW.day);
const NIGHT = toColours(SUN_GLOW.night);

const [SX, SY, SZ] = WEATHER_SUN;
const HALO_VERTICES = 4;
const POOL_END = 8;

function glowGeometry() {
  const halo = new THREE.PlaneGeometry(SUN_GLOW.haloSize, SUN_GLOW.haloSize)
    .rotateY(Math.PI / 2)
    .translate(SX + SUN_GLOW.haloLift, SY, SZ);
  const pool = new THREE.PlaneGeometry(SUN_GLOW.poolSize, SUN_GLOW.poolSize)
    .rotateX(-Math.PI / 2)
    .translate(SX + SUN_GLOW.poolReach, SUN_GLOW.poolY, SZ);
  const disc = new THREE.CircleGeometry(SUN_GLOW.discRadius, 32)
    .rotateY(Math.PI / 2)
    .translate(SX + SUN_GLOW.discLift, SY, SZ);
  const solidUv = disc.getAttribute("uv");
  for (let i = 0; i < solidUv.count; i++) solidUv.setXY(i, 0.5, 0.5);
  const merged = mergeGeometries([halo, pool, disc])!;
  const count = merged.getAttribute("position").count;
  merged.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 4).fill(1), 4));
  halo.dispose();
  pool.dispose();
  disc.dispose();
  return merged;
}

function paint(colours: THREE.BufferAttribute, from: number, to: number, colour: THREE.Color, alpha: number) {
  for (let i = from; i < to; i++) colours.setXYZW(i, colour.r, colour.g, colour.b, alpha);
}

export function SunGlow({ style, night }: { style: "pixel" | "line"; night: boolean }) {
  const texture = useMemo(() => glowTexture(), []);
  const geometry = useMemo(() => glowGeometry(), []);
  const material = useRef<Material>(null);
  const light = useRef<THREE.PointLight>(null);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }) => {
    const mode = night ? SUN_GLOW.night : SUN_GLOW.day;
    const colours = night ? NIGHT : DAY;
    const shimmer = 1 + SUN_GLOW.shimmer * Math.sin(clock.elapsedTime * 1.3);
    const m = material.current;
    if (m) {
      m.blending = night ? THREE.AdditiveBlending : THREE.NormalBlending;
      const attribute = geometry.getAttribute("color") as THREE.BufferAttribute;
      paint(attribute, 0, HALO_VERTICES, colours.glow, Math.min(1, mode.haloOpacity * shimmer));
      paint(attribute, HALO_VERTICES, POOL_END, colours.glow, Math.min(1, mode.poolOpacity * shimmer));
      paint(attribute, POOL_END, attribute.count, colours.disc, 1);
      attribute.needsUpdate = true;
    }
    if (light.current) light.current.intensity = mode.light * shimmer;
  });

  return (
    <group>
      <mesh geometry={geometry} renderOrder={5} frustumCulled={false} raycast={() => null}>
        <meshBasicMaterial ref={material} map={texture} vertexColors transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      {style === "pixel" && <pointLight ref={light} position={[SX + SUN_GLOW.lightReach, SY, SZ]} distance={SUN_GLOW.lightDistance} color={SUN_GLOW.lightColour} />}
    </group>
  );
}
