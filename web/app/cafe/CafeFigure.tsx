"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { BlueprintArea } from "@/app/styles/CornerScene";
import type { CafeFigureProps } from "@/lib/contracts/cafeLook";
import { figureKey, figureSpec } from "@/lib/cafe/figureSpec";
import { buildPerson } from "@/lib/cafe/characterStyles";
import { mergePerson } from "@/lib/cafe/mergePerson";

const GEOMETRIES = new Map<string, THREE.BufferGeometry>();

function geometryFor(look: CafeFigureProps["look"]): THREE.BufferGeometry {
  const key = figureKey(look.appearance, look.style);
  let geometry = GEOMETRIES.get(key);
  if (!geometry) {
    geometry = mergePerson(buildPerson(figureSpec(look.appearance, look.style)));
    GEOMETRIES.set(key, geometry);
  }
  return geometry;
}

export function CafeFigure({ look, blueprint, material }: CafeFigureProps & { blueprint?: BlueprintArea; material?: THREE.Material }) {
  const geometry = useMemo(() => geometryFor(look), [look]);
  const mesh = useRef<THREE.Mesh>(null);

  useLayoutEffect(() => {
    const m = mesh.current;
    return m && blueprint?.decorate ? blueprint.decorate(m) : undefined;
  }, [blueprint, geometry]);

  if (blueprint) {
    return (
      <mesh ref={mesh} geometry={geometry} renderOrder={2}>
        <primitive object={blueprint.material} attach="material" />
      </mesh>
    );
  }
  if (material) {
    return <mesh geometry={geometry} material={material} castShadow />;
  }
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0} />
    </mesh>
  );
}
