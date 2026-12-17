"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ANIMAL_STYLES } from "@/lib/cafe/animalStyles";
import { mergePerson } from "@/lib/cafe/mergePerson";

const COLS = 5;
const CELL_W = 3;
const CELL_H = 3.6;
const ROWS = 2;
const FEET_Y = -1.0;
const SPACING = 0.92;

function Animal({ styleIndex, role }: { styleIndex: number; role: number }) {
  const style = ANIMAL_STYLES[styleIndex];
  const geometry = useMemo(() => mergePerson(style.build(role)), [style, role]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.y = Math.max(0, Math.sin(clock.elapsedTime * 2 + role * 1.7 + styleIndex)) * 0.02;
  });
  const col = styleIndex % COLS;
  const row = Math.floor(styleIndex / COLS);
  const cx = (col - (COLS - 1) / 2) * CELL_W;
  const cy = ((ROWS - 1) / 2 - row) * CELL_H;
  const x = cx + (role - 1) * SPACING;
  return (
    <group position={[x, cy + FEET_Y, 0]} rotation={[0, (1 - role) * 0.2, 0]}>
      <mesh ref={ref} geometry={geometry}>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
    </group>
  );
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
      <ambientLight intensity={1.6} />
      <directionalLight position={[2, 4, 6]} intensity={2.2} />
      {ANIMAL_STYLES.map((s, i) => [0, 1, 2].map((r) => <Animal key={`${s.n}-${r}`} styleIndex={i} role={r} />))}
    </>
  );
}

export default function AnimalGrid() {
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
  return (
    <main style={page}>
      <h1 style={title}>Animal baristas: 10 art styles (dev only)</h1>
      <p style={sub}>
        Each style shows a scout, the manager and the checker. Scout: neckerchief and satchel. Manager: bow tie and cup. Checker: glasses and clipboard.
        {calls === null ? "" : ` Draw calls per frame: ${calls}.`}
      </p>
      <div ref={boxRef} data-testid="animal-box" style={{ ...box, aspectRatio: `${COLS * CELL_W} / ${ROWS * CELL_H}` }}>
        <div style={{ ...overlay, gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
          {ANIMAL_STYLES.map((s) => (
            <div key={s.n} style={{ ...cell, background: s.bg }} />
          ))}
        </div>
        <Canvas
          frameloop={visible ? "always" : "never"}
          dpr={0.5}
          gl={{ antialias: false, alpha: true }}
          orthographic
          camera={{ position: [0, 0, 10], left: -halfW, right: halfW, top: halfH, bottom: -halfH, near: 0.1, far: 50, manual: true }}
          style={{ position: "absolute", inset: 0, imageRendering: "pixelated" }}
        >
          <Scene halfW={halfW} halfH={halfH} onCalls={setCalls} />
        </Canvas>
        <div style={{ ...overlay, gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)`, pointerEvents: "none" }}>
          {ANIMAL_STYLES.map((s) => (
            <div key={s.n} style={labelCell}>
              <div style={number}>{s.n}</div>
              <div style={text}>
                <div style={name}>{s.name}</div>
                <div style={note}>{s.note}</div>
                <div style={cast}>{s.cast.join(", ")}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

const page: CSSProperties = { minHeight: "100vh", background: "#1b1320", color: "#f2e3c6", padding: 16, fontFamily: "var(--font-geist-sans), sans-serif" };
const title: CSSProperties = { fontSize: 18, margin: "0 0 4px" };
const sub: CSSProperties = { fontSize: 13, margin: "0 0 12px", opacity: 0.8 };
const box: CSSProperties = { position: "relative", width: "100%", maxWidth: 1500, border: "1px solid #4a3a4d" };
const overlay: CSSProperties = { position: "absolute", inset: 0, display: "grid", gap: 0 };
const cell: CSSProperties = { borderRight: "1px solid #00000055", borderBottom: "1px solid #00000055" };
const labelCell: CSSProperties = { position: "relative" };
const number: CSSProperties = { position: "absolute", top: 6, left: 12, fontSize: "clamp(32px, 4vw, 64px)", fontWeight: 800, lineHeight: 1, color: "#ffffffdd", textShadow: "2px 2px 0 #000" };
const text: CSSProperties = { position: "absolute", left: 10, right: 10, bottom: 8 };
const name: CSSProperties = { fontSize: "clamp(12px, 1.2vw, 18px)", fontWeight: 700 };
const note: CSSProperties = { fontSize: "clamp(10px, 0.9vw, 13px)", opacity: 0.85, lineHeight: 1.25 };
const cast: CSSProperties = { fontSize: "clamp(9px, 0.8vw, 12px)", opacity: 0.6, marginTop: 2 };
