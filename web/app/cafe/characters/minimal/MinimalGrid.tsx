"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildCell, figureX, MINIMAL_ROLES, MINIMAL_STYLES, type MinimalStyle } from "@/lib/cafe/minimalStyles";

const COLS = 2;
const ROWS = 5;
const CELL_W = 13.6;
const CELL_H = 5.7;
const STRIP = 1.15;
const BUDGET = 150;

function Cell({ style }: { style: MinimalStyle }) {
  const geo = useMemo(() => buildCell(style), [style]);
  useEffect(() => () => Object.values(geo).forEach((g) => g?.dispose()), [geo]);
  const glowRef = useRef<THREE.MeshBasicMaterial>(null);
  const ref = useRef<THREE.Group>(null);
  const col = (style.n - 1) % COLS;
  const row = Math.floor((style.n - 1) / COLS);
  const cx = (col - (COLS - 1) / 2) * CELL_W;
  const feetY = ((ROWS - 1) / 2 - row) * CELL_H - CELL_H / 2 + STRIP;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + style.n;
    if (ref.current) ref.current.position.y = feetY + Math.sin(t * 1.4) * 0.012;
    glowRef.current?.color.setScalar(0.85 + 0.15 * Math.sin(t * 1.8));
  });
  const m = style.mat;
  return (
    <group ref={ref} position={[cx, feetY, 0]}>
      {geo.body && (
        <mesh geometry={geo.body}>
          <meshPhysicalMaterial vertexColors metalness={m.metal ?? 0} roughness={m.rough} clearcoat={m.coat} clearcoatRoughness={0.4} envMapIntensity={m.env} />
        </mesh>
      )}
      {geo.glow && (
        <mesh geometry={geo.glow}>
          <meshBasicMaterial ref={glowRef} vertexColors toneMapped={false} />
        </mesh>
      )}
      {geo.glass && (
        <mesh geometry={geo.glass} renderOrder={2}>
          <meshPhysicalMaterial vertexColors metalness={0} roughness={m.rough} transparent opacity={m.glassOpacity ?? 0.25} depthWrite={false} envMapIntensity={m.env} />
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
    scene.environmentIntensity = 0.8;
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
      <hemisphereLight args={["#f3f6ff", "#6a6470", 0.7]} />
      <directionalLight position={[3, 5, 7]} intensity={1.7} color="#fff6ea" />
      <directionalLight position={[-5, 3, 4]} intensity={0.6} color="#dce8ff" />
      {MINIMAL_STYLES.map((s) => (
        <Cell key={s.n} style={s} />
      ))}
    </>
  );
}

export default function MinimalGrid() {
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
      <h1 style={title}>Minimal futuristic characters: 10 styles, full team of 10 (dev only)</h1>
      <p style={sub}>
        Left to right in every cell: manager, three scouts, menu, analyst, pricer, forecaster, drafter, checker.
        <span data-testid="minimal-calls">{calls === null ? "" : ` Draw calls per frame: ${calls} (budget ${BUDGET}).`}</span>
      </p>
      <div ref={boxRef} data-testid="minimal-box" style={{ ...box, aspectRatio: `${COLS * CELL_W} / ${ROWS * CELL_H}` }}>
        <div style={{ ...overlay, ...grid }}>
          {MINIMAL_STYLES.map((s) => (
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
          {MINIMAL_STYLES.map((s) => (
            <div key={s.n} style={{ ...labelCell, color: s.ink }}>
              <div style={header}>
                <div style={number}>{s.n}</div>
                <div>
                  <div style={name}>{s.name}</div>
                  <div style={note}>{s.note}</div>
                  <div style={cue}>{s.cueText}</div>
                </div>
              </div>
              {MINIMAL_ROLES.map((r, i) => (
                <div key={r.id} style={{ ...roleLabel, left: `${((figureX(i) + CELL_W / 2) / CELL_W) * 100}%` }}>
                  {r.label}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

const page: CSSProperties = { minHeight: "100vh", background: "#101216", color: "#e8ecf2", padding: 16, fontFamily: "var(--font-geist-sans), sans-serif" };
const title: CSSProperties = { fontSize: 18, margin: "0 0 4px" };
const sub: CSSProperties = { fontSize: 13, margin: "0 0 12px", opacity: 0.8 };
const box: CSSProperties = { position: "relative", width: "100%", maxWidth: 1500, border: "1px solid #2a2d36" };
const overlay: CSSProperties = { position: "absolute", inset: 0, display: "grid", gap: 0 };
const cell: CSSProperties = { borderRight: "1px solid #00000033", borderBottom: "1px solid #00000033" };
const labelCell: CSSProperties = { position: "relative" };
const header: CSSProperties = { position: "absolute", top: 8, left: 14, right: 14, display: "flex", gap: 12, alignItems: "flex-start" };
const number: CSSProperties = { fontSize: "clamp(26px, 3vw, 44px)", fontWeight: 300, lineHeight: 1, opacity: 0.55 };
const name: CSSProperties = { fontSize: "clamp(13px, 1.2vw, 18px)", fontWeight: 600 };
const note: CSSProperties = { fontSize: "clamp(10px, 0.85vw, 13px)", opacity: 0.8, lineHeight: 1.25 };
const cue: CSSProperties = { fontSize: "clamp(9px, 0.72vw, 11px)", opacity: 0.6, marginTop: 1 };
const roleLabel: CSSProperties = { position: "absolute", bottom: "3%", transform: "translateX(-50%)", fontSize: "clamp(9px, 0.78vw, 12px)", fontWeight: 600, whiteSpace: "nowrap", opacity: 0.85 };
