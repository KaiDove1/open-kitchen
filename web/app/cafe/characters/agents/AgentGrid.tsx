"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  AGENT_CELL_H,
  AGENT_CELL_W,
  AGENT_ROLES,
  AGENT_ROW_PITCH,
  AGENT_STYLES,
  agentFeetY,
  agentX,
  buildAgentCell,
  motionize,
  type AgentStyle,
} from "@/lib/cafe/agentStyles";

const COLS = 2;
const ROWS = 5;
const BUDGET = 150;

const TIME = { value: 0 };

type Shared = { body: THREE.MeshPhysicalMaterial; glow: THREE.MeshBasicMaterial };

function Cell({ style, shared }: { style: AgentStyle; shared: Shared }) {
  const geo = useMemo(() => buildAgentCell(style), [style]);
  useEffect(() => () => Object.values(geo).forEach((g) => g?.dispose()), [geo]);
  const col = (style.n - 1) % COLS;
  const row = Math.floor((style.n - 1) / COLS);
  const cx = (col - (COLS - 1) / 2) * AGENT_CELL_W;
  const cy = ((ROWS - 1) / 2 - row) * AGENT_CELL_H;
  return (
    <group position={[cx, cy, 0]}>
      {geo.body && <mesh geometry={geo.body} material={shared.body} />}
      {geo.glow && <mesh geometry={geo.glow} material={shared.glow} />}
    </group>
  );
}

function Scene({ halfW, halfH, onCalls }: { halfW: number; halfH: number; onCalls: (n: number) => void }) {
  const get = useThree((s) => s.get);
  const frames = useRef(0);
  const shared = useMemo<Shared>(() => {
    const body = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.5, envMapIntensity: 0.9 });
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    motionize(body, TIME);
    motionize(glow, TIME);
    return { body, glow };
  }, []);
  useEffect(() => () => {
    shared.body.dispose();
    shared.glow.dispose();
  }, [shared]);
  useLayoutEffect(() => {
    const camera = get().camera as THREE.OrthographicCamera;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }, [get, halfW, halfH]);
  useEffect(() => {
    const { gl, scene } = get();
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.7;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [get]);
  useFrame(({ clock, gl }) => {
    TIME.value = clock.elapsedTime;
    frames.current += 1;
    if (frames.current === 30) onCalls(gl.info.render.calls);
  });
  return (
    <>
      <hemisphereLight args={["#f3f6ff", "#6a6470", 0.8]} />
      <directionalLight position={[3, 5, 7]} intensity={1.6} color="#fff6ea" />
      <directionalLight position={[-5, 3, 4]} intensity={0.6} color="#dce8ff" />
      {AGENT_STYLES.map((s) => (
        <Cell key={s.n} style={s} shared={shared} />
      ))}
    </>
  );
}

export default function AgentGrid() {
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
  const halfW = (COLS * AGENT_CELL_W) / 2;
  const halfH = (ROWS * AGENT_CELL_H) / 2;
  const grid = { gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` };
  const pct = (x: number, y: number) => ({ left: `${((x + AGENT_CELL_W / 2) / AGENT_CELL_W) * 100}%`, top: `${((AGENT_CELL_H / 2 - y) / AGENT_CELL_H) * 100}%` });
  return (
    <main style={page}>
      <h1 style={title}>Agent crew: 10 directions, full team of 10 each (dev only)</h1>
      <p style={sub}>
        Top row of each cell: manager, scout 1, scout 2, scout 3, menu. Bottom row: analyst, pricer, forecaster, drafter, checker.
        <span data-testid="agents-calls">{calls === null ? "" : ` Draw calls per frame: ${calls} (budget ${BUDGET}).`}</span>
      </p>
      <div ref={boxRef} data-testid="agents-box" style={{ ...box, aspectRatio: `${COLS * AGENT_CELL_W} / ${ROWS * AGENT_CELL_H}` }}>
        <div style={{ ...overlay, ...grid }}>
          {AGENT_STYLES.map((v) => (
            <div key={v.n} style={{ ...cell, background: v.bg }} />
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
          {AGENT_STYLES.map((v) => (
            <div key={v.n} style={{ ...labelCell, color: v.ink }}>
              <div style={header}>
                <div style={number}>{v.n}</div>
                <div>
                  <div style={name}>{v.name}</div>
                  <div style={note}>{v.pitch}</div>
                </div>
              </div>
              {AGENT_ROLES.map((r, i) => (
                <div key={r.id} style={{ ...roleLabel, ...pct(agentX(i), agentFeetY(i) - 0.32) }}>
                  {r.label}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p style={sub}>Row pitch {AGENT_ROW_PITCH}. Motion runs in the vertex shader, so all 10 cells share two materials.</p>
    </main>
  );
}

const page: CSSProperties = { minHeight: "100vh", background: "#101216", color: "#e8ecf2", padding: 16, fontFamily: "var(--font-geist-sans), sans-serif" };
const title: CSSProperties = { fontSize: 18, margin: "0 0 4px" };
const sub: CSSProperties = { fontSize: 13, margin: "0 0 12px", opacity: 0.8 };
const box: CSSProperties = { position: "relative", width: "100%", maxWidth: 1700, border: "1px solid #2a2d36" };
const overlay: CSSProperties = { position: "absolute", inset: 0, display: "grid", gap: 0 };
const cell: CSSProperties = { borderRight: "1px solid #00000033", borderBottom: "1px solid #00000033" };
const labelCell: CSSProperties = { position: "relative" };
const header: CSSProperties = { position: "absolute", top: 8, left: 14, right: 14, display: "flex", gap: 12, alignItems: "flex-start" };
const number: CSSProperties = { fontSize: "clamp(26px, 3vw, 44px)", fontWeight: 300, lineHeight: 1, opacity: 0.55 };
const name: CSSProperties = { fontSize: "clamp(13px, 1.2vw, 18px)", fontWeight: 600 };
const note: CSSProperties = { fontSize: "clamp(10px, 0.85vw, 13px)", opacity: 0.8, lineHeight: 1.25 };
const roleLabel: CSSProperties = { position: "absolute", transform: "translate(-50%, -50%)", fontSize: "clamp(9px, 0.78vw, 12px)", fontWeight: 600, whiteSpace: "nowrap", opacity: 0.85 };
