"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAFE_CLOCK, cafeClockHands } from "@/lib/contracts/cafe";
import { FLOOR, WALL_CLOCK } from "@/lib/cafe/layout";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";

const FACE_X = -FLOOR.width / 2 + 0.085;
const HAND_LENGTH = { hour: 0.26, minute: 0.38, second: 0.43 };
const SECOND_TAIL = 0.08;

function setHand(positions: THREE.BufferAttribute, index: number, angle: number, length: number, tail = 0) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const y = WALL_CLOCK.y;
  const z = WALL_CLOCK.z;
  const reach = length * WALL_CLOCK.size;
  const back = tail * WALL_CLOCK.size;
  positions.setXYZ(index * 2, FACE_X, y - cos * back, z + sin * back);
  positions.setXYZ(index * 2 + 1, FACE_X, y + cos * reach, z - sin * reach);
}

export function LineClock({ mode }: { mode: LineMode }) {
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
    return g;
  }, []);
  const material = useMemo(() => new THREE.LineBasicMaterial({ color: LINE_STYLE.day.edgeStrong }), []);
  const last = useRef(-Infinity);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame(() => {
    material.color.set(mode === "night" ? LINE_STYLE.night.dot : LINE_STYLE.day.edgeStrong);
    const now = performance.now();
    if (now - last.current < (reduced ? CAFE_CLOCK.reducedTickMs : CAFE_CLOCK.tickMs)) return;
    last.current = now;
    const hands = cafeClockHands(new Date(), reduced);
    const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
    setHand(positions, 0, hands.hour, HAND_LENGTH.hour);
    setHand(positions, 1, hands.minute, HAND_LENGTH.minute);
    if (hands.second !== null) setHand(positions, 2, hands.second, HAND_LENGTH.second, SECOND_TAIL);
    geometry.setDrawRange(0, hands.second === null ? 4 : 6);
    positions.needsUpdate = true;
  });

  return <lineSegments geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />;
}
