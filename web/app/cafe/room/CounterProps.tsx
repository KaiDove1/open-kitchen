"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CLICKABLE_PROPS } from "@/lib/cafe/layout";
import { Clickable, useReaction } from "./Clickable";
import { box, bitsGeometry, cyl, propMaterial } from "./propBits";

const CUP_BODY = [
  cyl([0, 0.01, 0], [0.2, 0.02, 0.2], "cream"),
  cyl([0, 0.09, 0], [0.14, 0.14, 0.14], "teal"),
  cyl([0, 0.162, 0], [0.115, 0.008, 0.115], "choc"),
  box([0.09, 0.09, 0], [0.04, 0.08, 0.02], "teal"),
];
const CUP_GEOMETRY = bitsGeometry(CUP_BODY);
const PUFF_GEOMETRY = new THREE.BoxGeometry(0.05, 0.05, 0.05);
const steamMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false });
const PUFF_X = [-0.03, 0.01, 0.04];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function CoffeeCup() {
  const steam = useRef<THREE.Group>(null);
  const { start, busy } = useReaction(1.8, (u) => {
    steam.current?.children.forEach((puff, k) => {
      const v = clamp01((u - k * 0.15) / 0.7);
      puff.visible = v > 0 && v < 1;
      puff.position.set(PUFF_X[k] + Math.sin(v * 6 + k) * 0.03, 0.2 + v * 0.35, 0);
      puff.scale.setScalar(1 - 0.4 * v);
    });
    steamMaterial.opacity = 0.85 * (1 - u);
  });
  return (
    <Clickable name="prop-cup" scale={1.8} geometry={CUP_GEOMETRY} position={CLICKABLE_PROPS.cup.at} onActivate={() => !busy() && start()}>
      <mesh geometry={CUP_GEOMETRY} material={propMaterial} />
      <group ref={steam}>
        {PUFF_X.map((x) => (
          <mesh key={x} geometry={PUFF_GEOMETRY} material={steamMaterial} visible={false} />
        ))}
      </group>
    </Clickable>
  );
}

const RADIO_BODY = [
  box([0, 0.075, 0], [0.26, 0.15, 0.1], "teal"),
  box([-0.06, 0.07, 0.052], [0.1, 0.1, 0.01], "dark"),
  box([0.07, 0.09, 0.052], [0.05, 0.05, 0.01], "cream"),
  box([0.07, 0.04, 0.052], [0.03, 0.03, 0.01], "red"),
  box([0, 0.16, 0], [0.12, 0.02, 0.02], "dark"),
  box([0.1, 0.22, 0], [0.01, 0.14, 0.01], "steel", -0.4),
];
const RADIO_GEOMETRY = bitsGeometry(RADIO_BODY);
const NOTE_GEOMETRY = bitsGeometry([
  box([0, 0, 0], [0.045, 0.035, 0.02], "navy"),
  box([0.02, 0.05, 0], [0.012, 0.09, 0.02], "navy"),
  box([0.04, 0.09, 0], [0.04, 0.012, 0.02], "navy", -0.5),
]);
const NOTE_COUNT = 3;

export function Radio() {
  const notes = useRef<THREE.Group>(null);
  const playing = useRef(false);
  useFrame((state) => {
    if (!playing.current || !notes.current) return;
    const t = state.clock.elapsedTime;
    notes.current.children.forEach((note, k) => {
      const v = (t * 0.35 + k / NOTE_COUNT) % 1;
      note.position.set(-0.08 + k * 0.08 + Math.sin(v * 6 + k * 2) * 0.04, 0.26 + v * 0.45, 0);
      note.rotation.z = Math.sin(v * 7 + k) * 0.3;
      note.scale.setScalar(1 - v * 0.4);
    });
  });
  const toggle = () => {
    playing.current = !playing.current;
    if (notes.current) notes.current.visible = playing.current;
  };
  return (
    <Clickable name="prop-radio" scale={1.5} geometry={RADIO_GEOMETRY} position={CLICKABLE_PROPS.radio.at} rotationY={CLICKABLE_PROPS.radio.turn} onActivate={toggle}>
      <mesh geometry={RADIO_GEOMETRY} material={propMaterial} />
      <group ref={notes} visible={false}>
        {Array.from({ length: NOTE_COUNT }, (_, k) => (
          <mesh key={k} geometry={NOTE_GEOMETRY} material={propMaterial} />
        ))}
      </group>
    </Clickable>
  );
}

const JAR_BODY = [
  cyl([0, 0.085, 0], [0.17, 0.17, 0.17], "cream"),
  box([0, 0.09, 0.086], [0.09, 0.07, 0.01], "pastry"),
  box([0.02, 0.095, 0.092], [0.02, 0.02, 0.005], "choc"),
  box([-0.02, 0.08, 0.092], [0.02, 0.02, 0.005], "choc"),
];
const LID_BITS = [cyl([0, 0, 0], [0.19, 0.03, 0.19], "terracotta"), cyl([0, 0.03, 0], [0.06, 0.03, 0.06], "terracotta")];
const JAR_BODY_GEOMETRY = bitsGeometry(JAR_BODY);
const LID_GEOMETRY = bitsGeometry(LID_BITS);
const JAR_OUTLINE = bitsGeometry([...JAR_BODY, ...LID_BITS.map((b) => ({ ...b, at: [b.at[0], b.at[1] + 0.185, b.at[2]] as typeof b.at }))]);
const LID_REST_Y = 0.185;

export function CookieJar() {
  const lid = useRef<THREE.Mesh>(null);
  const { start, busy } = useReaction(1.3, (u) => {
    if (!lid.current) return;
    lid.current.position.y = LID_REST_Y + 0.1 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u * 0.4);
    lid.current.rotation.y = u * Math.PI * 2;
    lid.current.rotation.z = Math.sin(u * Math.PI * 8) * 0.15 * (1 - u);
  });
  return (
    <Clickable name="prop-cookie-jar" scale={1.6} geometry={JAR_OUTLINE} position={CLICKABLE_PROPS.cookieJar.at} onActivate={() => !busy() && start()}>
      <mesh geometry={JAR_BODY_GEOMETRY} material={propMaterial} />
      <mesh ref={lid} geometry={LID_GEOMETRY} material={propMaterial} position={[0, LID_REST_Y, 0]} />
    </Clickable>
  );
}
