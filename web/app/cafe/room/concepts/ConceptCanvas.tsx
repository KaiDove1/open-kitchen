"use client";

import { useLayoutEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getArtStyle } from "@/app/styles/artStyles";
import { Figure, Lights, StyleProvider } from "@/app/styles/CornerScene";
import { Blocks } from "../Blocks";
import type { Concept } from "./concept";

const PIXEL = getArtStyle("pixel");

// Point the camera at the target once (the frame loop is "demand", so nothing runs per frame).
function Aim({ target }: { target: [number, number, number] }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    camera.lookAt(new THREE.Vector3(...target));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, target, invalidate]);
  return null;
}

// One concept in its own small canvas: pixel ratio 0.3, sharp pixels, drawn only when something changes.
export function ConceptCanvas({ concept }: { concept: Concept }) {
  const { camera } = concept;
  return (
    <Canvas
      role="img"
      aria-label={`${concept.name}: ${concept.note}`}
      shadows
      frameloop="demand"
      dpr={0.3}
      gl={{ antialias: false }}
      camera={{ position: camera.position, fov: camera.fov }}
      style={{ imageRendering: "pixelated" }}
    >
      <color attach="background" args={[concept.background]} />
      <StyleProvider style={PIXEL}>
        <Lights />
        <Blocks blocks={concept.blocks} />
        {concept.agents.map((a) => (
          <group key={a.role} position={a.at} rotation={[0, a.turn, 0]}>
            <Figure />
          </group>
        ))}
      </StyleProvider>
      <Aim target={camera.target} />
    </Canvas>
  );
}
