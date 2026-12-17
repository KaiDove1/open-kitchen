"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, type RootState } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { getArtStyle } from "@/app/styles/artStyles";
import {
  BlueprintProvider,
  Chair,
  DOOR_Z,
  disposeArea,
  Figure,
  Lights,
  makeArea,
  PendantLamp,
  Plant,
  Room,
  StyleProvider,
  setCut,
  Table,
} from "@/app/styles/CornerScene";
import { makeDraft } from "@/app/cafe/DraftBlueprint";
import {
  BP_LOOKS,
  FX_MODES,
  FX_SECONDS,
  cutPlanes,
  isAgentBlueprint,
  parseBpLook,
  parseFx,
  quantizeFront,
  type BpLook,
  type Cut,
  type FxMode,
} from "@/lib/cafe/blueprint";
import { CHARACTER_STATES, STATE_LABEL, type CharacterState } from "@/lib/cafe/characterState";
import { moveTowards, pathLength, pointAlongPath, type FloorPoint } from "@/lib/cafe/walk";

const PIXEL = getArtStyle("pixel");
const BLUEPRINT = getArtStyle("blueprint");

const BLUEPRINT_OPACITY = 0.45; // stronger than 0.25, which was too faint without a blue background behind it
const TILE = 0.3; // floor tile size in metres
const PIXEL_SCALE = 0.3; // render at 30% resolution, then scale up with sharp pixels
const WALK_SPEED = 1.2; // metres per second
const FADE_METRES = 0.4; // without the door effect, the agent fades out over the last part of the walk
const HOME_TURN = -Math.PI / 2.4; // which way the agent faces at its spot
const SCAN_COLOUR = BLUEPRINT.edges; // the moving line and the pulse use the blueprint edge colour
const DOOR_GLOW = PIXEL.palette.glow; // the door frame uses the pixel palette's glow colour
const DOOR_X = -1.435; // just in front of the door
const GLOW_FADE_PER_SECOND = 2.5;
const GLOW_STEPS = 4; // the door glow changes in this many steps, like the pixels

// The agent's spot, then a walk around the chair to the door in the left wall.
// With the door effect on, the walk ends at the door itself (the agent steps into the light frame).
const HOME: FloorPoint = { x: 0.85, z: 0.35 };
const pathTo = (endX: number): FloorPoint[] => [HOME, { x: 0.55, z: 1.2 }, { x: endX, z: DOOR_Z }];
const PATH_PLAIN = pathTo(-1.25);
const PATH_DOOR = pathTo(-1.4);
const GLOW_RANGE = 0.8; // the door lights up when the agent is this close (metres)

// Demo text only. Later these come from `events.summary`.
const BUBBLE: Partial<Record<CharacterState, string>> = {
  working: "Reading this week's supplier prices",
  back_with_results: "Back with 3 findings",
};
const TICKER = "Scout is out: checking opening hours of 4 cafes nearby";

// Faces keep their see-through strength; edge lines fade fully and carry the hum.
function setBlueprintOpacity(faces: THREE.Material, edges: THREE.Material, fade: number, hum: number) {
  faces.opacity = BLUEPRINT_OPACITY * fade;
  edges.opacity = fade * hum;
}

type Fx = { mode: FxMode; door: boolean; reduced: boolean; look: BpLook };

// What the pixel canvas works out each frame (walk, fade, where the line is). In the "real" look a second canvas
// on top reads this to draw the full-resolution blueprint figure in the same place.
type Sim = {
  visible: boolean;
  blueVisible: boolean; // false once the whole figure is pixel again (nothing to draw on top)
  pos: THREE.Vector3;
  turn: number;
  fade: number;
  hum: number;
  cut: Cut;
  lineVisible: boolean;
  line: [number, number, number];
};
const newSim = (): Sim => ({
  visible: true, blueVisible: false, pos: new THREE.Vector3(HOME.x, 0, HOME.z), turn: HOME_TURN, fade: 1, hum: 1,
  cut: cutPlanes("scan", 1, false, HOME), lineVisible: false, line: [0, 0, 0],
});

// Moving line that shows where the figure is switching (pixel steps). Off when still.
function ScanLine({ mode, mesh }: { mode: FxMode; mesh: RefObject<THREE.Mesh | null> }) {
  return (
    <mesh ref={mesh} visible={false} rotation={[0, mode === "sweep" ? Math.PI / 4 : 0, 0]}>
      <boxGeometry args={mode === "sweep" ? [0.03, 1.5, 0.6] : [0.7, 0.03, 0.7]} />
      <meshBasicMaterial color={SCAN_COLOUR} toneMapped={false} />
    </mesh>
  );
}

// The same moving line, drawn by the full-resolution canvas: a thin bright outline with a faint sheet inside.
function CrispScanLine({ mode, sim }: { mode: FxMode; sim: RefObject<Sim> }) {
  const group = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const flat = mode === "sweep" ? new THREE.PlaneGeometry(0.6, 1.5) : new THREE.PlaneGeometry(0.7, 0.7);
    if (mode === "sweep") flat.rotateY(Math.PI / 2);
    else flat.rotateX(-Math.PI / 2);
    return {
      flat,
      outline: new THREE.EdgesGeometry(flat),
      fill: new THREE.MeshBasicMaterial({ color: SCAN_COLOUR, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
      stroke: new THREE.LineBasicMaterial({ color: SCAN_COLOUR, toneMapped: false }),
    };
  }, [mode]);
  useEffect(() => () => { parts.flat.dispose(); parts.outline.dispose(); parts.fill.dispose(); parts.stroke.dispose(); }, [parts]);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.visible = sim.current.lineVisible;
    g.position.set(...sim.current.line);
  });
  return (
    <group ref={group} visible={false} rotation={[0, mode === "sweep" ? Math.PI / 4 : 0, 0]} renderOrder={5}>
      <mesh geometry={parts.flat} material={parts.fill} renderOrder={5} raycast={() => null} />
      <lineSegments geometry={parts.outline} material={parts.stroke} renderOrder={5} raycast={() => null} />
    </group>
  );
}

// Light frame around the door, with a soft glow inside. It lights up while an agent passes through.
function DoorFrame({ group, panel }: { group: RefObject<THREE.Group | null>; panel: RefObject<THREE.MeshBasicMaterial | null> }) {
  const bar = (pos: [number, number, number], size: [number, number, number]) => (
    <mesh position={pos}>
      <boxGeometry args={size} />
      <meshBasicMaterial color={DOOR_GLOW} toneMapped={false} />
    </mesh>
  );
  return (
    <group ref={group} visible={false}>
      {bar([DOOR_X, 0.5, DOOR_Z - 0.33], [0.04, 1.04, 0.04])}
      {bar([DOOR_X, 0.5, DOOR_Z + 0.33], [0.04, 1.04, 0.04])}
      {bar([DOOR_X, 1.03, DOOR_Z], [0.04, 0.04, 0.7])}
      <mesh position={[DOOR_X, 0.5, DOOR_Z]}>
        <boxGeometry args={[0.02, 1.0, 0.62]} />
        <meshBasicMaterial ref={panel} color={DOOR_GLOW} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

// The agent: stands at its spot, walks to the door when away, walks back when done.
// Blueprint is the agent's own look: it switches between pixel and blueprint with the moving line (fx.mode).
// It also moves the speech bubble (plain HTML outside the canvas) to sit above its head.
function Agent({ state, onArrive, bubbleRef, base, fx, simRef }: {
  state: CharacterState;
  simRef: RefObject<Sim>;
  base: { faces: THREE.Material; edges: THREE.LineBasicMaterial };
  onArrive: () => void;
  bubbleRef: RefObject<HTMLDivElement | null>;
  fx: Fx;
}) {
  const path = fx.door ? PATH_DOOR : PATH_PLAIN;
  const length = pathLength(path);
  const group = useRef<THREE.Group>(null);
  const line = useRef<THREE.Mesh>(null);
  const doorGroup = useRef<THREE.Group>(null);
  const doorPanel = useRef<THREE.MeshBasicMaterial>(null);
  const walked = useRef(0); // metres along the path
  const arrived = useRef(false); // told the parent we are back at the desk
  const head = useRef(new THREE.Vector3());
  const change = useRef({ target: null as boolean | null, front: 1 }); // pixel/blueprint change in progress
  const glow = useRef(0);

  // The agent's own blueprint look: same colours as the style, its own materials so fades do not touch anything else.
  // In the "real" look the blueprint is drawn by the overlay canvas, so this canvas draws only the pixel body.
  const real = fx.look === "real";
  const area = useMemo(() => {
    const a = makeArea(base, cutPlanes("scan", 1, false, HOME));
    a.layer = real ? "pixel" : "both";
    return a;
  }, [base, real]);
  useEffect(() => () => disposeArea(area), [area]);

  useFrame(({ camera, size, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const before = walked.current;
    const target = state === "away" ? length : 0;
    walked.current = moveTowards(before, target, WALK_SPEED * dt);
    const moving = walked.current !== before;
    const goingBack = walked.current < before;
    const p = pointAlongPath(path, walked.current);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = moving ? (goingBack ? p.heading + Math.PI : p.heading) : HOME_TURN;

    // Visibility. With the door effect the agent stays solid until it steps into the light; otherwise it fades near the door.
    const gone = walked.current >= length;
    const fade = fx.door || fx.reduced ? 1 : Math.min(1, Math.max(0, (length - walked.current) / FADE_METRES));
    g.visible = fx.door || fx.reduced ? !gone : fade > 0;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material !== area.material) {
        o.material.transparent = fade < 1;
        o.material.opacity = fade;
      }
    });

    // Pixel <-> blueprint: a moving line crosses the body in steps. Reduced motion or "off" switches at once.
    const wantBlueprint = isAgentBlueprint(state, walked.current === 0);
    const c = change.current;
    if (c.target !== wantBlueprint) {
      const instant = c.target === null || fx.mode === "off" || fx.reduced;
      c.target = wantBlueprint;
      c.front = instant ? 1 : 0;
    }
    c.front = moveTowards(c.front, 1, dt / FX_SECONDS);
    const front = quantizeFront(c.front);
    const cut = cutPlanes(fx.mode, front, c.target, p);
    setCut(area, cut);
    const showLine = front < 1 && fx.mode !== "off" && !fx.reduced && g.visible;
    const l = line.current;
    if (l) {
      l.visible = showLine && !real;
      l.position.set(...cut.line);
    }

    // A soft hum on the edge lines while working. Reduced motion: steady.
    const hum = state === "working" && !fx.reduced ? 0.8 + 0.2 * Math.sin(clock.elapsedTime * 4) : 1;
    setBlueprintOpacity(area.material, area.edgeMaterial, fade, hum);

    // Hand over to the overlay canvas (real look).
    const out = simRef.current;
    out.visible = g.visible;
    out.blueVisible = c.target === true || front < 1;
    out.pos.copy(g.position);
    out.turn = g.rotation.y;
    out.fade = fade;
    out.hum = hum;
    out.cut = cut;
    out.lineVisible = showLine;
    out.line = cut.line;

    // Door light: on while the agent is close to the door and moving through it, then it fades out.
    const nearDoor = fx.door && !fx.reduced && length - walked.current > 0.001 && length - walked.current < GLOW_RANGE && walked.current > 0;
    glow.current = moveTowards(glow.current, nearDoor ? 1 : 0, GLOW_FADE_PER_SECOND * dt);
    const steppedGlow = Math.round(glow.current * GLOW_STEPS) / GLOW_STEPS;
    if (doorGroup.current) doorGroup.current.visible = steppedGlow > 0;
    if (doorPanel.current) doorPanel.current.opacity = steppedGlow * 0.8;

    // Put the bubble above the head: 3D point -> screen pixels.
    const bubble = bubbleRef.current;
    if (bubble) {
      head.current.set(p.x, 1.6, p.z).project(camera);
      const x = ((head.current.x + 1) / 2) * size.width;
      const y = ((1 - head.current.y) / 2) * size.height;
      bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      bubble.style.opacity = String(g.visible ? fade : 0);
    }

    if (walked.current > 0) arrived.current = false;
    if (state === "back_with_results" && walked.current === 0 && !arrived.current) {
      arrived.current = true;
      onArrive();
    }
  });

  return (
    <>
      <group ref={group} position={[HOME.x, 0, HOME.z]} rotation={[0, HOME_TURN, 0]}>
        <BlueprintProvider area={area}>
          <Figure />
        </BlueprintProvider>
      </group>
      {!real && <ScanLine mode={fx.mode} mesh={line} />}
      <DoorFrame group={doorGroup} panel={doorPanel} />
    </>
  );
}

// ---- The overlay canvas ("real" look) -------------------------------------------------------------------------------
// A second, transparent canvas on top of the pixel one, at full screen resolution. It has the camera and the controls;
// the pixel canvas copies its camera each frame and is drawn from here, so the two always show the same frame.
// It draws (1) the room as depth only, no colour, so desks and walls hide the figure, and (2) the blueprint figure.

const DEPTH_STYLE = { ...PIXEL, material: "unlit" as const, opacity: undefined, shadows: false, edges: undefined, outlines: undefined };

const DRAFT_STYLE = { ...DEPTH_STYLE, segments: 24 }; // smooth round shapes: a drawing has no pixel-blocky curves

function DepthRoom() {
  const group = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      if (o instanceof THREE.Mesh && !Array.isArray(o.material)) {
        o.material.colorWrite = false;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
  }, []);
  return (
    <group ref={group}>
      <StyleProvider style={DEPTH_STYLE}>
        <Room tile={TILE} door />
        <Table />
        <Chair position={[0, 0, -0.68]} turn={0} />
        <Chair position={[0, 0, 0.68]} turn={Math.PI} />
        <PendantLamp />
        <Plant position={[-1.15, 0, -1.15]} />
      </StyleProvider>
    </group>
  );
}

// Draws both canvases from one animation loop (both are set to `frameloop="never"`). Not from inside one canvas's own
// frame callback: react-three-fiber keeps its frame state in module variables, so drawing one canvas from inside the
// other's frame breaks the outer frame. Order each frame: camera (overlay controls) -> pixel canvas (works out the
// walk and draws the pixel room) -> overlay (draws the crisp figure from what the pixel canvas worked out).
function useTwoCanvasLoop(enabled: boolean, pixel: RefObject<RootState | null>, overlay: RefObject<RootState | null>) {
  useEffect(() => {
    if (!enabled) return;
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const p = pixel.current;
      const o = overlay.current;
      if (!p || !o) return;
      const t = (performance.now() - start) / 1000;
      (o.controls as { update?: () => void } | null)?.update?.(); // no damping, so a second update per frame is harmless
      p.camera.position.copy(o.camera.position);
      p.camera.quaternion.copy(o.camera.quaternion);
      p.camera.updateMatrixWorld();
      p.advance(t, false);
      o.advance(t, false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, pixel, overlay]);
}

function DraftAgent({ sim, fx }: { sim: RefObject<Sim>; fx: Fx }) {
  const draft = useMemo(() => makeDraft(cutPlanes("scan", 1, false, HOME)), []);
  useEffect(() => () => draft.dispose(), [draft]);
  const body = useRef<THREE.Group>(null);
  const feet = useRef<THREE.Group>(null);
  useFrame(({ size }) => {
    const g = body.current;
    const f = feet.current;
    if (!g || !f) return;
    const now = sim.current;
    const show = now.visible && now.blueVisible;
    g.visible = show;
    f.visible = show;
    if (!show) return;
    g.position.copy(now.pos);
    g.rotation.y = now.turn;
    g.updateMatrixWorld();
    f.position.copy(now.pos);
    draft.setFigure(g.matrixWorld);
    draft.setSize(size.width, size.height);
    setCut(draft.area, now.cut);
    draft.setLook(now.fade, now.hum);
  });
  return (
    <>
      <group ref={body} visible={false}>
        <StyleProvider style={DRAFT_STYLE}>
          <BlueprintProvider area={draft.area}>
            <Figure />
          </BlueprintProvider>
        </StyleProvider>
      </group>
      <group ref={feet} visible={false}>
        <primitive object={draft.extras} />
      </group>
      <CrispScanLine mode={fx.mode} sim={sim} />
    </>
  );
}

// `?state=working` (or away, back_with_results) opens the page in that state, for tests and screenshots.
// `?fx=scan|sweep|off` picks how the figure switches look; `?door=off` turns the door light off.
function readQuery() {
  const q = new URLSearchParams(window.location.search);
  const asked = q.get("state");
  return {
    state: CHARACTER_STATES.find((s) => s === asked) ?? "idle",
    mode: parseFx(q.get("fx")),
    door: q.get("door") !== "off",
    look: parseBpLook(q.get("bp")),
  };
}

// Three-quarter view; the camera can only swing a little.
function Controls({ makeDefault = false }: { makeDefault?: boolean }) {
  return (
    <OrbitControls
      makeDefault={makeDefault}
      enableDamping={!makeDefault}
      target={[0, 0.5, 0]}
      enablePan={false}
      enableZoom={false}
      minAzimuthAngle={Math.PI / 4 - 0.35}
      maxAzimuthAngle={Math.PI / 4 + 0.35}
      minPolarAngle={0.7}
      maxPolarAngle={1.1}
    />
  );
}

export default function PrototypeCanvas() {
  const [initial] = useState(readQuery);
  const [state, setState] = useState<CharacterState>(initial.state);
  const [mode, setMode] = useState<FxMode>(initial.mode);
  const [door, setDoor] = useState(initial.door);
  const [look, setLook] = useState<BpLook>(initial.look);
  const real = look === "real";
  const sim = useRef(newSim());
  const pixelStore = useRef<RootState | null>(null);
  const overlayStore = useRef<RootState | null>(null);
  useTwoCanvasLoop(real, pixelStore, overlayStore);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const bubbleRef = useRef<HTMLDivElement>(null);
  // "Back with N findings" shows only once the agent is sitting at its desk, not while it is still walking in.
  const [seated, setSeated] = useState(false);
  const bubble = state === "back_with_results" && !seated ? undefined : BUBBLE[state];

  // The agent's two blueprint materials: see-through blue faces and white edge lines. The agent clones them.
  const materials = useMemo(
    () => ({
      faces: new THREE.MeshBasicMaterial({
        color: BLUEPRINT.palette.wall,
        transparent: true,
        opacity: BLUEPRINT_OPACITY,
        depthWrite: false,
      }),
      edges: new THREE.LineBasicMaterial({ color: BLUEPRINT.edges, transparent: true }),
    }),
    [],
  );
  useEffect(
    () => () => {
      materials.faces.dispose();
      materials.edges.dispose();
    },
    [materials],
  );

  // Back at the desk: show "back with results" for a moment, then idle.
  const onArrive = () => {
    setSeated(true);
    setTimeout(() => setState((s) => (s === "back_with_results" ? "idle" : s)), 1200);
  };
  const done = () => {
    setSeated(false);
    setState((s) => (s === "away" ? "back_with_results" : "idle"));
  };

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <h1 style={srOnly}>Cafe corner prototype</h1>
      <Canvas
        role="img"
        aria-label={`3D prototype of one cafe desk with one scout. State: ${STATE_LABEL[state]}.${bubble ? ` ${bubble}.` : ""}`}
        key={look}
        shadows
        dpr={PIXEL_SCALE}
        gl={{ antialias: false }}
        frameloop={real ? "never" : "always"}
        camera={{ position: [3.8, 3.4, 3.8], fov: 34 }}
        style={{ imageRendering: "pixelated" }}
        onCreated={(state) => {
          state.gl.localClippingEnabled = true;
          pixelStore.current = state;
          state.camera.lookAt(0, 0.5, 0);
        }}
      >
        <color attach="background" args={[PIXEL.background]} />
        <StyleProvider style={PIXEL}>
          <Lights />
          {/* The room stays pixel. Only the agent turns blueprint. */}
          <Room tile={TILE} door />
          <Table />
          <Chair position={[0, 0, -0.68]} turn={0} />
          <Chair position={[0, 0, 0.68]} turn={Math.PI} />
          <PendantLamp />
          <Plant position={[-1.15, 0, -1.15]} />
          <Agent state={state} onArrive={onArrive} bubbleRef={bubbleRef} base={materials} fx={{ mode, door, reduced, look }} simRef={sim} />
        </StyleProvider>
        {!real && <Controls />}
      </Canvas>
      {real && (
        <Canvas
          aria-hidden
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
          camera={{ position: [3.8, 3.4, 3.8], fov: 34 }}
          style={{ position: "absolute", inset: 0 }}
          frameloop="never"
          onCreated={(state) => { state.gl.localClippingEnabled = true; overlayStore.current = state; }}
        >
          <DepthRoom />
          <DraftAgent sim={sim} fx={{ mode, door, reduced, look }} />
          <Controls makeDefault />
        </Canvas>
      )}

      {/* Plain HTML over the canvas, so text stays crisp and never pixelated. */}
      <div style={panelStyle}>
        <strong>Prototype: Pixel retro, agent turns blueprint</strong>
        <span>State: {STATE_LABEL[state]}</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Button disabled={state !== "idle"} onClick={() => setState("working")}>Start working</Button>
          <Button disabled={state !== "idle" && state !== "working"} onClick={() => setState("away")}>Go out</Button>
          <Button disabled={state !== "working" && state !== "away"} onClick={done}>Done</Button>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span>Change:</span>
          {FX_MODES.map((m) => (
            <Button key={m} pressed={m === mode} onClick={() => setMode(m)}>
              {m === "scan" ? "Scan line" : m === "sweep" ? "Side sweep" : "Instant"}
            </Button>
          ))}
          <Button pressed={door} onClick={() => setDoor(!door)}>Door light {door ? "on" : "off"}</Button>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span>Blueprint look:</span>
          {BP_LOOKS.map((m) => (
            <Button key={m} pressed={m === look} onClick={() => setLook(m)}>
              {m === "real" ? "Realistic blueprint" : "Pixel blueprint"}
            </Button>
          ))}
        </div>
        <small style={{ opacity: 0.75 }}>
          Only the agent turns blueprint (working, away, walking back). The room stays pixel. A line crosses the body
          when it switches ({real ? "crisp, at full screen resolution" : "in pixel steps"}). Inspired by the clean lab feel of Portal.
          {reduced ? " Reduced motion is on: no line, no hum, no door glow." : ""}
        </small>
      </div>
      {bubble && (
        <div ref={bubbleRef} style={bubbleStyle}>
          {bubble}
        </div>
      )}
      {state === "away" && <div style={tickerStyle}>{TICKER}</div>}
    </div>
  );
}

const srOnly: CSSProperties = {
  position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden",
  clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0,
};

const panelStyle: CSSProperties = {
  position: "absolute",
  top: 16,
  left: 16,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: "12px 14px",
  background: "rgba(45, 30, 47, 0.85)",
  color: "#f2e3c6",
  borderRadius: 8,
  fontFamily: "var(--font-geist-sans), sans-serif",
  fontSize: 14,
  maxWidth: 360,
};

function Button({ disabled = false, pressed, onClick, children }: {
  disabled?: boolean;
  pressed?: boolean; // for on/off and choice buttons
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: "6px 12px",
        borderRadius: 6,
        border: "1px solid #f2e3c6",
        background: pressed === false ? "#2d1e2f" : "#00798c",
        outline: pressed ? "2px solid #ffe066" : "none",
        color: "#ffffff",
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.4 : 1,
        fontSize: 14,
      }}
    >
      {children}
    </button>
  );
}

const tickerStyle: CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  bottom: 0,
  padding: "10px 16px",
  background: "rgba(29, 63, 115, 0.92)",
  color: "#e8f1ff",
  fontFamily: "var(--font-geist-mono), monospace",
  fontSize: 14,
};

const bubbleStyle: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  pointerEvents: "none",
  opacity: 0, // shown by the agent once it has placed the bubble
  whiteSpace: "nowrap",
  padding: "4px 10px",
  background: "#ffffff",
  color: "#2d1e2f",
  borderRadius: 6,
  fontFamily: "var(--font-geist-sans), sans-serif",
  fontSize: 13,
  boxShadow: "0 1px 3px #0005",
};
