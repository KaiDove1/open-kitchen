"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrthographicCamera } from "three";
import { LINE_CAMERA } from "@/lib/cafe/cameraFrame";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";
import { LineAgents, type AgentLive } from "./LineAgents";
import { LabelLayer, LabelProjector } from "./LineLabels";
import { LineRoom } from "./LineRoom";

const TARGET: [number, number, number] = [-0.3, 0.9, -0.3];
const FIT_WIDTH_METRES = 14;
const FIT_HEIGHT_METRES = 9.6;

function fitZoom(camera: OrthographicCamera, width: number, height: number) {
  camera.zoom = Math.min(width / FIT_WIDTH_METRES, height / FIT_HEIGHT_METRES);
  camera.updateProjectionMatrix();
}

function Fit() {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    fitZoom(camera, size.width, size.height);
  }, [camera, size]);
  return null;
}

function Stats() {
  const gl = useThree((s) => s.gl);
  const last = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 0.5) return;
    last.current = clock.elapsedTime;
    const el = document.getElementById("line-stats");
    if (!el) return;
    const { calls, triangles, lines, points } = gl.info.render;
    el.textContent = `draw calls ${calls} (budget ${LINE_STYLE.drawCallBudget}) · triangles ${triangles} · line segments ${lines} · points ${points}`;
    el.dataset.calls = String(calls);
  });
  return null;
}

export default function LineCanvas({ mode, onToggle, speed }: { mode: LineMode; onToggle: () => void; speed: number }) {
  const box = useRef<HTMLDivElement>(null);
  const registry = useRef<Record<string, AgentLive>>({});
  const [hovered, setHovered] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const background = mode === "day" ? LINE_STYLE.day.background : LINE_STYLE.night.background;

  return (
    <div ref={box} style={{ position: "relative", width: "100%", height: "100%", background, cursor: hovered ? "pointer" : "default" }}>
      <Canvas
        role="img"
        aria-label="Line-art view of the cafe room with ten agents, drawn as a technical illustration"
        orthographic
        dpr={[1, 2]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [10, 9, 10], zoom: 60, near: -60, far: 120 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={[background]} />
        <Fit />
        <LineRoom mode={mode} hovered={hovered} onHover={setHovered} onToggle={onToggle} />
        <LineAgents mode={mode} hovered={hovered} onHover={setHovered} registry={registry} speed={speed} />
        <LabelProjector mode={mode} hovered={hovered} registry={registry} />
        <Stats />
        <OrbitControls
          target={TARGET}
          enablePan={false}
          minZoom={30}
          maxZoom={140}
          minPolarAngle={LINE_CAMERA.minPolarAngle}
          maxPolarAngle={LINE_CAMERA.maxPolarAngle}
          minAzimuthAngle={LINE_CAMERA.minAzimuthAngle}
          maxAzimuthAngle={LINE_CAMERA.maxAzimuthAngle}
        />
      </Canvas>
      <LabelLayer mode={mode} />
    </div>
  );
}
