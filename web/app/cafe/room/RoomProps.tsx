"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAFE_CLOCK, cafeClockHandsFrom, cafeClockTextFrom, easternClock } from "@/lib/contracts/cafe";
import { COLON, SEGMENTS, VERTICES_PER_BOX, clockFaceVertexCount, litSegments, segmentFirstVertex } from "@/lib/cafe/clockDigits";
import { BACK_WALL, CLICKABLE_PROPS, FLOOR, WALL_CLOCK } from "@/lib/cafe/layout";
import { Clickable, useReaction } from "./Clickable";
import { hex } from "./block";
import { box, bitsGeometry, cyl, propMaterial } from "./propBits";

const ease = (u: number) => u * u * (3 - 2 * u);
const TAU = Math.PI * 2;

const POT = [
  cyl([0, 0.13, 0], [0.3, 0.26, 0.3], "terracotta"),
  cyl([0, 0.265, 0], [0.34, 0.04, 0.34], "terracotta"),
  cyl([0, 0.28, 0], [0.28, 0.02, 0.28], "choc"),
];
const LEAVES = [
  box([-0.1, 0.2, 0], [0.08, 0.45, 0.04], "leaf", 0.5),
  box([0.1, 0.22, 0], [0.08, 0.45, 0.04], "leaf2", -0.5),
  box([0, 0.25, 0.08], [0.08, 0.45, 0.04], "leafDark", 0, 0.4),
  box([0, 0.25, -0.08], [0.08, 0.45, 0.04], "leaf", 0, -0.4),
  box([-0.02, 0.3, 0], [0.07, 0.5, 0.04], "leaf2", 0.1),
  box([0, 0.55, 0], [0.12, 0.1, 0.12], "pink"),
  box([0, 0.56, 0.062], [0.05, 0.05, 0.01], "mustard"),
];
const POT_GEOMETRY = bitsGeometry(POT);
const LEAVES_GEOMETRY = bitsGeometry(LEAVES);
const PLANT_OUTLINE = bitsGeometry([...POT, ...LEAVES.map((b) => ({ ...b, at: [b.at[0], b.at[1] + 0.28, b.at[2]] as typeof b.at }))]);

export function WigglePlant() {
  const leaves = useRef<THREE.Mesh>(null);
  const { start, busy } = useReaction(1.4, (u) => {
    if (!leaves.current) return;
    leaves.current.rotation.z = Math.sin(u * Math.PI * 6) * 0.16 * (1 - u);
    leaves.current.rotation.x = Math.cos(u * Math.PI * 5) * 0.08 * (1 - u);
  });
  return (
    <Clickable name="prop-plant" geometry={PLANT_OUTLINE} position={CLICKABLE_PROPS.plant.at} onActivate={() => !busy() && start()}>
      <mesh geometry={POT_GEOMETRY} material={propMaterial} />
      <mesh ref={leaves} geometry={LEAVES_GEOMETRY} material={propMaterial} position={[0, 0.28, 0]} />
    </Clickable>
  );
}

const BELL_BASE = [cyl([0, 0.01, 0], [0.15, 0.02, 0.15], "dark")];
const BELL_DOME = [
  cyl([0, 0.03, 0], [0.12, 0.06, 0.12], "mustard"),
  cyl([0, 0.07, 0], [0.07, 0.03, 0.07], "mustard"),
  cyl([0, 0.1, 0], [0.025, 0.03, 0.025], "red"),
];
const BELL_BASE_GEOMETRY = bitsGeometry(BELL_BASE);
const BELL_DOME_GEOMETRY = bitsGeometry(BELL_DOME);
const BELL_OUTLINE = bitsGeometry([...BELL_BASE, ...BELL_DOME.map((b) => ({ ...b, at: [b.at[0], b.at[1] + 0.02, b.at[2]] as typeof b.at }))]);

export function DeskBell() {
  const dome = useRef<THREE.Mesh>(null);
  const { start, busy } = useReaction(1, (u) => {
    if (!dome.current) return;
    const bounce = Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u);
    dome.current.position.y = 0.02 + 0.07 * bounce;
    dome.current.scale.y = 1 - 0.12 * bounce;
  });
  return (
    <Clickable name="prop-bell" scale={1.8} geometry={BELL_OUTLINE} position={CLICKABLE_PROPS.bell.at} onActivate={() => !busy() && start()}>
      <mesh geometry={BELL_BASE_GEOMETRY} material={propMaterial} />
      <mesh ref={dome} geometry={BELL_DOME_GEOMETRY} material={propMaterial} position={[0, 0.02, 0]} />
    </Clickable>
  );
}

const LAMP_BODY = [
  cyl([0, 0.012, 0], [0.1, 0.024, 0.1], "dark"),
  box([0, 0.12, 0], [0.015, 0.22, 0.015], "steel"),
  box([0.045, 0.23, 0], [0.1, 0.015, 0.015], "steel"),
];
const LAMP_SHADE = [cyl([0, 0, 0], [0.13, 0.07, 0.13], "orange")];
const LAMP_BODY_GEOMETRY = bitsGeometry(LAMP_BODY);
const LAMP_SHADE_GEOMETRY = bitsGeometry(LAMP_SHADE);
const LAMP_SHADE_AT: [number, number, number] = [0.09, 0.2, 0];
const LAMP_OUTLINE = bitsGeometry([...LAMP_BODY, ...LAMP_SHADE.map((b) => ({ ...b, at: LAMP_SHADE_AT }))]);
const LAMP_GLOW = 1.6;

export function DeskLamp() {
  const shade = useRef<THREE.MeshStandardMaterial>(null);
  const lit = useRef(false);
  const { start, busy } = useReaction(0.5, (u) => {
    if (!shade.current) return;
    shade.current.emissiveIntensity = LAMP_GLOW * (lit.current ? u : 1 - u);
  });
  const toggle = () => {
    if (busy()) return;
    lit.current = !lit.current;
    start();
  };
  return (
    <Clickable name="prop-lamp" scale={1.6} geometry={LAMP_OUTLINE} position={CLICKABLE_PROPS.lamp.at} rotationY={CLICKABLE_PROPS.lamp.turn} onActivate={toggle}>
      <mesh geometry={LAMP_BODY_GEOMETRY} material={propMaterial} />
      <mesh geometry={LAMP_SHADE_GEOMETRY} position={LAMP_SHADE_AT}>
        <meshStandardMaterial ref={shade} vertexColors roughness={0.85} flatShading emissive="#fff1c0" emissiveIntensity={0} />
      </mesh>
    </Clickable>
  );
}

const VACUUM = [
  cyl([0, 0.025, 0], [0.36, 0.05, 0.36], "dark"),
  cyl([0, 0.07, 0], [0.32, 0.04, 0.32], "steelLight"),
  cyl([0, 0.1, 0], [0.1, 0.02, 0.1], "teal"),
  box([0, 0.045, 0.17], [0.2, 0.05, 0.03], "red"),
  box([0.1, 0.095, 0.06], [0.03, 0.015, 0.03], "green"),
];
const VACUUM_GEOMETRY = bitsGeometry(VACUUM);
const VACUUM_REST_YAW = Math.PI / 2;

export function RobotVacuum() {
  const mover = useRef<THREE.Group>(null);
  const { home, loopRadius } = CLICKABLE_PROPS.vacuum;
  const { start, busy } = useReaction(2.2, (u) => {
    if (!mover.current) return;
    const a = u * TAU;
    mover.current.position.set(home[0] + loopRadius * Math.sin(a), home[1], home[2] + loopRadius * (1 - Math.cos(a)));
    mover.current.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
  });
  return (
    <group ref={mover} position={home} rotation={[0, VACUUM_REST_YAW, 0]}>
      <Clickable name="prop-vacuum" scale={1.4} geometry={VACUUM_GEOMETRY} onActivate={() => !busy() && start()}>
        <mesh geometry={VACUUM_GEOMETRY} material={propMaterial} />
      </Clickable>
    </group>
  );
}

const CLOCK_SCALE = WALL_CLOCK.size / 0.5;
const PANEL_Y = WALL_CLOCK.panel.y - WALL_CLOCK.y;
const DIGIT_Z = 0.092;
const CLOCK_FACE = [
  box([0, 0, 0.08], [WALL_CLOCK.size + 0.1, WALL_CLOCK.size + 0.1, 0.014], "dark"),
  box([0, 0, 0.088], [WALL_CLOCK.size, WALL_CLOCK.size, 0.01], "paper"),
  ...[[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => box([dx * WALL_CLOCK.size * 0.4, dy * WALL_CLOCK.size * 0.4, 0.096], [0.04, 0.04, 0.01], "dark")),
  box([0, 0, 0.098], [0.06, 0.06, 0.01], "dark"),
  box([0, PANEL_Y, 0.08], [WALL_CLOCK.panel.width, WALL_CLOCK.panel.height, 0.014], "dark"),
  ...COLON.offsets.map((dy) => box([COLON.x, PANEL_Y + dy, DIGIT_Z], [COLON.size, COLON.size, 0.008], "screen")),
];
const FIRST_SEGMENT = CLOCK_FACE.length;
const SEGMENT_BITS = SEGMENTS.map((s) => box([s.x, PANEL_Y + s.y, DIGIT_Z], [s.width, s.height, 0.008], "ledOff"));
const CLOCK_FACE_GEOMETRY = bitsGeometry([...CLOCK_FACE, ...SEGMENT_BITS]);
const LED_ON = new THREE.Color(hex("screen"));
const LED_OFF = new THREE.Color(hex("ledOff"));
const HOUR_HAND = bitsGeometry([box([0, 0.065 * CLOCK_SCALE, 0], [0.06, 0.13 * CLOCK_SCALE, 0.006], "dark")]);
const MINUTE_HAND = bitsGeometry([box([0, 0.1 * CLOCK_SCALE, 0], [0.045, 0.2 * CLOCK_SCALE, 0.006], "dark")]);
const SECOND_HAND = bitsGeometry([box([0, 0.105 * CLOCK_SCALE, 0], [0.02, 0.21 * CLOCK_SCALE, 0.004], "red")]);
const CLOCK_OUTLINE = bitsGeometry([
  box([0, 0, 0.07], [WALL_CLOCK.size + 0.12, WALL_CLOCK.size + 0.12, 0.07], "paper"),
  box([0, PANEL_Y, 0.07], [WALL_CLOCK.panel.width + 0.02, WALL_CLOCK.panel.height + 0.02, 0.07], "paper"),
]);

function paintDigits(geometry: THREE.BufferGeometry, text: string) {
  const colours = geometry.getAttribute("color") as THREE.BufferAttribute;
  if (colours.count !== clockFaceVertexCount(FIRST_SEGMENT)) return;
  litSegments(text).forEach((lit, i) => {
    const colour = lit ? LED_ON : LED_OFF;
    const first = segmentFirstVertex(FIRST_SEGMENT, i);
    for (let v = first; v < first + VERTICES_PER_BOX; v++) colours.setXYZ(v, colour.r, colour.g, colour.b);
  });
  colours.needsUpdate = true;
}

export function WallClock() {
  const hour = useRef<THREE.Mesh>(null);
  const minute = useRef<THREE.Mesh>(null);
  const second = useRef<THREE.Mesh>(null);
  const reduced = useRef(false);
  const lastTick = useRef(-Infinity);
  const shownText = useRef("");

  const showTime = (spin = 0) => {
    if (!hour.current || !minute.current || !second.current) return;
    const eastern = easternClock(new Date());
    const text = cafeClockTextFrom(eastern);
    if (reduced.current && !spin && text === shownText.current) return;
    const hands = cafeClockHandsFrom(eastern, reduced.current);
    hour.current.rotation.z = -(hands.hour + spin / 12);
    minute.current.rotation.z = -(hands.minute + spin);
    second.current.visible = hands.second !== null;
    if (hands.second !== null) second.current.rotation.z = -hands.second;
    if (text !== shownText.current) {
      shownText.current = text;
      paintDigits(CLOCK_FACE_GEOMETRY, text);
    }
  };

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastTick.current = -Infinity;
    shownText.current = "";
  }, []);

  const { start, busy } = useReaction(2, (u) => showTime(u >= 1 ? 0 : ease(u) * TAU));

  useFrame(() => {
    if (busy()) return;
    const now = performance.now();
    if (now - lastTick.current < CAFE_CLOCK.tickMs) return;
    lastTick.current = now;
    showTime();
  });

  const spin = () => {
    if (busy() || reduced.current) return;
    start();
  };

  return (
    <Clickable name="prop-clock" geometry={CLOCK_OUTLINE} position={[-FLOOR.width / 2, WALL_CLOCK.y, WALL_CLOCK.z]} rotationY={Math.PI / 2} onActivate={spin}>
      <mesh geometry={CLOCK_FACE_GEOMETRY} material={propMaterial} />
      <mesh ref={hour} geometry={HOUR_HAND} material={propMaterial} position={[0, 0, 0.102]} />
      <mesh ref={minute} geometry={MINUTE_HAND} material={propMaterial} position={[0, 0, 0.108]} />
      <mesh ref={second} geometry={SECOND_HAND} material={propMaterial} position={[0, 0, 0.114]} />
    </Clickable>
  );
}

const BLIND_WIDTH = 1.86;
const BLIND_RAIL = [box([0, 0, 0], [BLIND_WIDTH + 0.1, 0.07, 0.07], "woodDark")];
const BLIND_CLOTH = bitsGeometry([
  box([0, -0.5, 0], [BLIND_WIDTH, 1, 0.02], "cream"),
  ...[-0.7, -0.35, 0, 0.35, 0.7].map((x) => box([x, -0.5, 0.011], [0.05, 1, 0.004], "sageLight")),
]);
const BLIND_BAR = bitsGeometry([box([0, 0, 0], [BLIND_WIDTH + 0.04, 0.04, 0.04], "woodDark")]);
const BLIND_RAIL_GEOMETRY = bitsGeometry(BLIND_RAIL);
const BLIND_FRAME_WIDTH = BLIND_WIDTH + 0.1;
const BLIND_FRAME_DEPTH = 0.04;
const BLIND_FRAME_BAR = 0.05;
const blindFrame = (drop: number) => [
  box([0, 0, 0], [BLIND_FRAME_WIDTH, BLIND_FRAME_BAR, BLIND_FRAME_DEPTH], "cream"),
  box([0, -drop, 0], [BLIND_FRAME_WIDTH, BLIND_FRAME_BAR, BLIND_FRAME_DEPTH], "cream"),
  box([-BLIND_FRAME_WIDTH / 2, -drop / 2, 0], [BLIND_FRAME_BAR, drop, BLIND_FRAME_DEPTH], "cream"),
  box([BLIND_FRAME_WIDTH / 2, -drop / 2, 0], [BLIND_FRAME_BAR, drop, BLIND_FRAME_DEPTH], "cream"),
];

export function WindowBlinds() {
  const { window: index, top, drop, rolled } = CLICKABLE_PROPS.blinds;
  const [x0, x1] = BACK_WALL.windows[index];
  const blindOutline = useMemo(() => bitsGeometry(blindFrame(drop + 0.05)), [drop]);
  const cloth = useRef<THREE.Mesh>(null);
  const bar = useRef<THREE.Mesh>(null);
  const height = useRef(rolled);
  const from = useRef(rolled);
  const target = useRef(rolled);
  const { start, busy } = useReaction(1.1, (u) => {
    if (!cloth.current || !bar.current) return;
    const h = from.current + (target.current - from.current) * ease(u);
    height.current = h;
    cloth.current.scale.y = h;
    bar.current.position.y = -h;
  });
  const toggle = () => {
    if (busy()) return;
    from.current = height.current;
    target.current = target.current > rolled ? rolled : drop;
    start();
  };
  return (
    <Clickable name="prop-blinds" geometry={blindOutline} position={[(x0 + x1) / 2, top, -FLOOR.depth / 2 + 0.07]} onActivate={toggle}>
      <mesh geometry={BLIND_RAIL_GEOMETRY} material={propMaterial} />
      <mesh ref={cloth} geometry={BLIND_CLOTH} material={propMaterial} scale={[1, rolled, 1]} />
      <mesh ref={bar} geometry={BLIND_BAR} material={propMaterial} position={[0, -rolled, 0]} />
    </Clickable>
  );
}
