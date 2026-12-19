"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAFE_CLOCK, cafeClockHandsFrom, cafeClockTextFrom, easternClock } from "@/lib/contracts/cafe";
import { FLOOR, WALL_CLOCK } from "@/lib/cafe/layout";
import { COLON, SEGMENTS, SEGMENT_COUNT, litSegments } from "@/lib/cafe/clockDigits";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";

const FACE_X = -FLOOR.width / 2 + 0.085;
const HAND_LENGTH = { hour: 0.26, minute: 0.38, second: 0.43 };
const SECOND_TAIL = 0.08;
const HAND_VERTICES = 6;
const DIGIT_Y = WALL_CLOCK.panel.y;
const SEGMENT_VERTICES = SEGMENT_COUNT * 2;
const COLON_VERTICES = COLON.offsets.length * 2;
const TOTAL_VERTICES = HAND_VERTICES + SEGMENT_VERTICES + COLON_VERTICES;

function setHand(positions: THREE.BufferAttribute, index: number, angle: number, length: number, tail = 0) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const reach = length * WALL_CLOCK.size;
  const back = tail * WALL_CLOCK.size;
  positions.setXYZ(index * 2, FACE_X, WALL_CLOCK.y - cos * back, WALL_CLOCK.z + sin * back);
  positions.setXYZ(index * 2 + 1, FACE_X, WALL_CLOCK.y + cos * reach, WALL_CLOCK.z - sin * reach);
}

function setSegment(positions: THREE.BufferAttribute, slot: number, lit: boolean) {
  const s = SEGMENTS[slot];
  const half = lit ? Math.max(s.width, s.height) / 2 : 0;
  const along = s.width > s.height ? [half, 0] : [0, half];
  const z = WALL_CLOCK.z - s.x;
  const y = DIGIT_Y + s.y;
  const first = HAND_VERTICES + slot * 2;
  positions.setXYZ(first, FACE_X, y - along[1], z + along[0]);
  positions.setXYZ(first + 1, FACE_X, y + along[1], z - along[0]);
}

function setColon(positions: THREE.BufferAttribute) {
  COLON.offsets.forEach((dy, i) => {
    const first = HAND_VERTICES + SEGMENT_VERTICES + i * 2;
    positions.setXYZ(first, FACE_X, DIGIT_Y + dy - COLON.size / 2, WALL_CLOCK.z - COLON.x);
    positions.setXYZ(first + 1, FACE_X, DIGIT_Y + dy + COLON.size / 2, WALL_CLOCK.z - COLON.x);
  });
}

export function LineClock({ mode }: { mode: LineMode }) {
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TOTAL_VERTICES * 3), 3));
    return g;
  }, []);
  const material = useMemo(() => new THREE.LineBasicMaterial({ color: LINE_STYLE.day.edgeStrong }), []);
  const last = useRef(-Infinity);
  const shownText = useRef("");
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame(() => {
    material.color.set(mode === "night" ? LINE_STYLE.night.dot : LINE_STYLE.day.edgeStrong);
    const now = performance.now();
    if (now - last.current < CAFE_CLOCK.tickMs) return;
    last.current = now;
    const eastern = easternClock(new Date());
    const text = cafeClockTextFrom(eastern);
    if (reduced && text === shownText.current) return;
    const hands = cafeClockHandsFrom(eastern, reduced);
    const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
    setHand(positions, 0, hands.hour, HAND_LENGTH.hour);
    setHand(positions, 1, hands.minute, HAND_LENGTH.minute);
    setHand(positions, 2, hands.second ?? 0, hands.second === null ? 0 : HAND_LENGTH.second, hands.second === null ? 0 : SECOND_TAIL);
    if (text !== shownText.current) {
      shownText.current = text;
      litSegments(text).forEach((lit, slot) => setSegment(positions, slot, lit));
      setColon(positions);
    }
    positions.needsUpdate = true;
  });

  return <lineSegments geometry={geometry} material={material} frustumCulled={false} raycast={() => null} />;
}
