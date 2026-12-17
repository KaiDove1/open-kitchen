"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { FUTURE_STYLES, Parts, type FutureStyle } from "@/lib/cafe/futureStyles";

const COLS = 5;
const ROWS = 2;
const CELL_W = 4.2;
const CELL_H = 4.9;
const STRIP = 1.3;
const SPACING = 1.3;

function Figure({ style, role }: { style: FutureStyle; role: number }) {
  const parts = useMemo(() => {
    const p = new Parts();
    style.build(p, role);
    return p.finish();
  }, [style, role]);
  useEffect(() => () => Object.values(parts).forEach((g) => g?.dispose()), [parts]);
  const m = style.mat;
  const bodyRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const glowRef = useRef<THREE.MeshBasicMaterial>(null);
  const ref = useRef<THREE.Group>(null);
  const col = (style.n - 1) % COLS;
  const row = Math.floor((style.n - 1) / COLS);
  const cx = (col - (COLS - 1) / 2) * CELL_W;
  const cy = ((ROWS - 1) / 2 - row) * CELL_H;
  const x = cx + (role - 1) * SPACING;
  const feetY = cy - CELL_H / 2 + STRIP;
  const phase = role * 1.3 + style.n * 0.7;
  const baseRot = (1 - role) * 0.14;
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.scale.y = 1 + Math.sin(t * 1.9 + phase) * 0.012;
    g.position.y = feetY + Math.max(0, Math.sin(t * 1.9 + phase)) * 0.015;
    g.rotation.y = baseRot + Math.sin(t * 0.6 + phase) * 0.05;
    const pulse = 0.72 + 0.28 * (Math.sin(t * 2.6 + phase) * 0.5 + 0.5);
    glowRef.current?.color.setScalar(pulse);
    if (m.opacity !== undefined && bodyRef.current) bodyRef.current.opacity = m.opacity + Math.sin(t * 7 + phase) * 0.03;
  });
  return (
    <group ref={ref} position={[x, feetY, 0]} rotation={[0, baseRot, 0]}>
      {parts.body && (
        <mesh geometry={parts.body}>
          <meshPhysicalMaterial
            ref={bodyRef}
            vertexColors
            metalness={m.metal}
            roughness={m.rough}
            clearcoat={m.coat}
            clearcoatRoughness={0.12}
            envMapIntensity={m.env}
            transparent={m.opacity !== undefined}
            opacity={m.opacity ?? 1}
            depthWrite={m.opacity === undefined}
          />
        </mesh>
      )}
      {parts.glow && (
        <mesh geometry={parts.glow}>
          <meshBasicMaterial ref={glowRef} vertexColors toneMapped={false} transparent={m.opacity !== undefined} />
        </mesh>
      )}
      {parts.glass && (
        <mesh geometry={parts.glass} renderOrder={2}>
          <meshPhysicalMaterial vertexColors metalness={0} roughness={0.05} transparent opacity={0.22} depthWrite={false} envMapIntensity={1.6} />
        </mesh>
      )}
    </group>
  );
}

function Environment() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { gl, scene } = get();
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.9;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [get]);
  return null;
}

function Scene({ halfW, halfH, onCalls }: { halfW: number; halfH: number; onCalls: (n: number) => void }) {
  const get = useThree((s) => s.get);
  const frames = useRef(0);
  useLayoutEffect(() => {
    const camera = get().camera as THREE.OrthographicCamera;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }, [get, halfW, halfH]);
  useFrame(({ gl }) => {
    frames.current += 1;
    if (frames.current === 30) onCalls(gl.info.render.calls);
  });
  return (
    <>
      <Environment />
      <hemisphereLight args={["#dfe9ff", "#3a2a4a", 0.7]} />
      <directionalLight position={[3, 5, 7]} intensity={2.3} color="#fff4e6" />
      <directionalLight position={[-5, 3, -4]} intensity={3} color="#5fd8ff" />
      <directionalLight position={[5, 1, 3]} intensity={0.7} color="#ff7ad0" />
      {FUTURE_STYLES.map((s) => [0, 1, 2].map((r) => <Figure key={`${s.n}-${r}`} style={s} role={r} />))}
    </>
  );
}

export default function FutureGrid() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [calls, setCalls] = useState<number | null>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const halfW = (COLS * CELL_W) / 2;
  const halfH = (ROWS * CELL_H) / 2;
  const grid = { gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` };
  return (
    <main style={page}>
      <h1 style={title}>Futuristic characters: 10 styles (dev only)</h1>
      <p style={sub}>
        Each style shows a scout, the manager and the checker, left to right.
        <span data-testid="future-calls">{calls === null ? "" : ` Draw calls per frame: ${calls}.`}</span>
      </p>
      <div ref={boxRef} data-testid="future-box" style={{ ...box, aspectRatio: `${COLS * CELL_W} / ${ROWS * CELL_H}` }}>
        <div style={{ ...overlay, ...grid }}>
          {FUTURE_STYLES.map((s) => (
            <div key={s.n} style={{ ...cell, background: s.bg }} />
          ))}
        </div>
        <Canvas
          frameloop={visible ? "always" : "never"}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
          orthographic
          camera={{ position: [0, 0, 10], left: -halfW, right: halfW, top: halfH, bottom: -halfH, near: 0.1, far: 50, manual: true }}
          style={{ position: "absolute", inset: 0 }}
        >
          <Scene halfW={halfW} halfH={halfH} onCalls={setCalls} />
        </Canvas>
        <div style={{ ...overlay, ...grid, pointerEvents: "none" }}>
          {FUTURE_STYLES.map((s) => (
            <div key={s.n} style={labelCell}>
              <div style={number}>{s.n}</div>
              <div style={text}>
                <div style={name}>{s.name}</div>
                <div style={note}>{s.note}</div>
                <div style={cast}>{s.cast.join("  |  ")}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

const page: CSSProperties = { minHeight: "100vh", background: "#0d0b14", color: "#e8ecf6", padding: 16, fontFamily: "var(--font-geist-sans), sans-serif" };
const title: CSSProperties = { fontSize: 18, margin: "0 0 4px" };
const sub: CSSProperties = { fontSize: 13, margin: "0 0 12px", opacity: 0.8 };
const box: CSSProperties = { position: "relative", width: "100%", maxWidth: 1900, border: "1px solid #2a2a40" };
const overlay: CSSProperties = { position: "absolute", inset: 0, display: "grid", gap: 0 };
const cell: CSSProperties = { borderRight: "1px solid #00000066", borderBottom: "1px solid #00000066" };
const labelCell: CSSProperties = { position: "relative" };
const number: CSSProperties = { position: "absolute", top: 6, left: 12, fontSize: "clamp(32px, 4vw, 64px)", fontWeight: 800, lineHeight: 1, color: "#ffffffdd", textShadow: "2px 2px 0 #000" };
const text: CSSProperties = { position: "absolute", left: 10, right: 10, bottom: 6, background: "#000000a8", borderRadius: 6, padding: "4px 8px" };
const name: CSSProperties = { fontSize: "clamp(12px, 1.2vw, 18px)", fontWeight: 700 };
const note: CSSProperties = { fontSize: "clamp(10px, 0.85vw, 13px)", opacity: 0.9, lineHeight: 1.25 };
const cast: CSSProperties = { fontSize: "clamp(9px, 0.7vw, 11px)", opacity: 0.6, marginTop: 2 };
