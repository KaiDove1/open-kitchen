"use client";

import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { CafeHoverPoint } from "@/lib/contracts/cafe";
import type { Vec3 } from "./block";

const OUTLINE_METRES = 0.03;
const HIT_PADDING = 0.05;
const HIT_MIN = 0.2;
const noRaycast = () => null;

const outlineMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.BackSide, toneMapped: false, fog: false });
const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

export function useReaction(duration: number, apply: (progress: number) => void) {
  const elapsed = useRef(-1);
  useFrame((_, delta) => {
    if (elapsed.current < 0) return;
    elapsed.current += delta;
    const progress = Math.min(1, elapsed.current / duration);
    apply(progress);
    if (progress >= 1) elapsed.current = -1;
  });
  const busy = useCallback(() => elapsed.current >= 0, []);
  const start = useCallback(() => {
    elapsed.current = 0;
  }, []);
  return { start, busy };
}

export type ClickableProps = {
  name: string;
  geometry: THREE.BufferGeometry;
  onActivate: () => void;
  position?: Vec3;
  rotationY?: number;
  scale?: number;
  hitSize?: Vec3;
  ownsCursor?: boolean;
  onPoint?: (point: CafeHoverPoint | null) => void;
  children?: ReactNode;
};

export function Clickable({ name, geometry, onActivate, position = [0, 0, 0], rotationY = 0, scale = 1, hitSize, ownsCursor = true, onPoint, children }: ClickableProps) {
  const outline = useRef<THREE.Mesh>(null);
  const hovered = useRef(false);

  const outlineWidth = OUTLINE_METRES / scale;
  const { centre, size } = useMemo(() => {
    const box = geometry.boundingBox ?? new THREE.Box3().setFromBufferAttribute(geometry.getAttribute("position") as THREE.BufferAttribute);
    return { centre: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) };
  }, [geometry]);

  const outlineScale = useMemo<Vec3>(
    () => [(size.x + 2 * outlineWidth) / Math.max(size.x, 0.001), (size.y + 2 * outlineWidth) / Math.max(size.y, 0.001), (size.z + 2 * outlineWidth) / Math.max(size.z, 0.001)],
    [size, outlineWidth],
  );
  const outlinePosition = useMemo<Vec3>(
    () => [centre.x * (1 - outlineScale[0]), centre.y * (1 - outlineScale[1]), centre.z * (1 - outlineScale[2])],
    [centre, outlineScale],
  );
  const hit = hitSize ?? [Math.max(size.x + HIT_PADDING, HIT_MIN), Math.max(size.y + HIT_PADDING, HIT_MIN), Math.max(size.z + HIT_PADDING, HIT_MIN)];

  const setHover = useCallback(
    (on: boolean) => {
      hovered.current = on;
      if (outline.current) outline.current.visible = on;
      if (ownsCursor) document.body.style.cursor = on ? "pointer" : "";
    },
    [ownsCursor],
  );

  useEffect(
    () => () => {
      if (hovered.current && ownsCursor) document.body.style.cursor = "";
    },
    [ownsCursor],
  );

  const point = (e: ThreeEvent<PointerEvent>) => onPoint?.({ clientX: e.nativeEvent.clientX, clientY: e.nativeEvent.clientY });

  return (
    <group name={name} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {children}
      <mesh ref={outline} name={`${name}-outline`} geometry={geometry} material={outlineMaterial} scale={outlineScale} position={outlinePosition} visible={false} raycast={noRaycast} renderOrder={3} />
      <mesh
        name={`${name}-hit`}
        material={hitMaterial}
        position={[centre.x, centre.y, centre.z]}
        onClick={(e) => {
          e.stopPropagation();
          onActivate();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          point(e);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          point(e);
        }}
        onPointerOut={() => {
          setHover(false);
          onPoint?.(null);
        }}
      >
        <boxGeometry args={hit} />
      </mesh>
    </group>
  );
}
