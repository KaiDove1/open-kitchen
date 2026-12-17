"use client";

import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Edges, Outlines } from "@react-three/drei";
import * as THREE from "three";
import type { Cut } from "@/lib/cafe/blueprint";
import type { ArtStyle, Palette } from "./artStyles";

export type Vec3 = [number, number, number];

// Every part reads the current style from here, so the scene is written once for all ten styles.
const StyleContext = createContext<ArtStyle | null>(null);

function useStyle(): ArtStyle {
  const style = useContext(StyleContext);
  if (!style) throw new Error("CornerScene parts must be inside <StyleProvider>");
  return style;
}

export function StyleProvider({ style, children }: { style: ArtStyle; children: ReactNode }) {
  return <StyleContext.Provider value={style}>{children}</StyleContext.Provider>;
}

// Optional blueprint look (used by the agent in /cafe and /cafe/prototype). Inside a BlueprintProvider every part is drawn
// twice: in its own style (cut by `pixelPlane`) and as blueprint (cut by `bluePlane`): see-through blue faces and white
// edge lines. The two planes decide which side shows which look, so a moving plane makes a clean pixel/blueprint switch.
// Planes are changed every frame without re-rendering React (see `setCut`).
export type BlueprintArea = {
  material: THREE.Material; // the see-through blue faces, shared by the parts
  edgeMaterial: THREE.LineBasicMaterial; // the white edge lines, shared by the parts
  pixelPlane: THREE.Plane;
  bluePlane: THREE.Plane;
  pixelVisible: boolean; // false when everything is blueprint (so the part casts no shadow)
  // Which looks this scene draws. "both" (default): pixel part plus a blueprint copy in the same scene.
  // "pixel": only the pixel part (the blueprint is drawn by another canvas). "blueprint": only the blueprint part,
  // using `material`, and `decorate` adds more meshes or lines to it (used by the full-resolution overlay).
  layer?: "both" | "pixel" | "blueprint";
  decorate?: (mesh: THREE.Mesh) => () => void;
};

// Make an area from the base blueprint materials. It clones them (the agent fades them without touching anything else).
// `cut` is where the planes start. Call `disposeArea` when done.
export function makeArea(base: { faces: THREE.Material; edges: THREE.LineBasicMaterial }, cut: Cut): BlueprintArea {
  const area: BlueprintArea = {
    material: base.faces.clone(),
    edgeMaterial: base.edges.clone(),
    pixelPlane: new THREE.Plane(),
    bluePlane: new THREE.Plane(),
    pixelVisible: true,
  };
  area.material.clippingPlanes = [area.bluePlane];
  area.edgeMaterial.clippingPlanes = [area.bluePlane];
  setCut(area, cut);
  return area;
}

export function disposeArea(area: BlueprintArea) {
  area.material.dispose();
  area.edgeMaterial.dispose();
}

export function setCut(area: BlueprintArea, cut: Cut) {
  area.pixelPlane.set(new THREE.Vector3(...cut.pixel.n), cut.pixel.c);
  area.bluePlane.set(new THREE.Vector3(...cut.blueprint.n), cut.blueprint.c);
  area.pixelVisible = cut.pixelVisible;
}

const BlueprintContext = createContext<BlueprintArea | null>(null);

// Wrap parts in this to let the blueprint area reach them. Pass `area={null}` to keep a group (the agent) in its own style.
export function BlueprintProvider({ area, children }: { area: BlueprintArea | null; children: ReactNode }) {
  return <BlueprintContext.Provider value={area}>{children}</BlueprintContext.Provider>;
}

// The material for one part, chosen by the style.
function Material({ colour }: { colour: keyof Palette }) {
  const s = useStyle();
  const color = s.palette[colour] ?? s.palette.floor;
  const isBulb = colour === "glow";
  const glow = isBulb ? (s.night ? 3 : 0.6) : 0;

  switch (s.material) {
    case "unlit":
      return <meshBasicMaterial color={color} transparent={s.opacity !== undefined} opacity={s.opacity ?? 1} />;
    case "toon":
      return <meshToonMaterial color={color} emissive={isBulb ? color : "#000000"} emissiveIntensity={glow} />;
    case "lambert":
      return <meshLambertMaterial color={color} emissive={isBulb ? color : "#000000"} emissiveIntensity={glow} />;
    default:
      return (
        <meshStandardMaterial
          color={color}
          roughness={0.85}
          metalness={colour === "metal" ? 0.3 : 0}
          flatShading={s.material === "flat"}
          emissive={isBulb ? color : "#000000"}
          emissiveIntensity={glow}
        />
      );
  }
}

type PartProps = {
  children: ReactNode;
  position: Vec3;
  rotation?: Vec3;
  colour: keyof Palette;
};

// One mesh: a shape (passed as children), its material, and optional outline or edge lines.
// Inside a blueprint area it becomes a SwitchingPart; otherwise it is a plain mesh that never changes.
export function Part(props: PartProps) {
  const area = useContext(BlueprintContext);
  if (!area) return <PlainPart {...props} />;
  return area.layer === "blueprint" ? <BlueprintOnlyPart {...props} area={area} /> : <SwitchingPart {...props} area={area} />;
}

// A part that is only drawn as blueprint (no pixel body). The overlay canvas uses this; `area.decorate` adds the extra layers.
function BlueprintOnlyPart({ children, position, rotation, area }: PartProps & { area: BlueprintArea }) {
  const mesh = useRef<THREE.Mesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    return m && area.decorate ? area.decorate(m) : undefined;
  }, [area]);
  return (
    <mesh ref={mesh} position={position} rotation={rotation} renderOrder={2}>
      {children}
      <primitive object={area.material} attach="material" />
    </mesh>
  );
}

function PlainPart({ children, position, rotation, colour }: PartProps) {
  const s = useStyle();
  return (
    <mesh position={position} rotation={rotation} castShadow={s.shadows} receiveShadow={s.shadows}>
      {children}
      <Material colour={colour} />
      {s.edges && <Edges color={s.edges} threshold={20} />}
      {s.outlines && <Outlines thickness={0.015} color={s.outlines} />}
    </mesh>
  );
}

// A part inside a blueprint area: its own style plus a blueprint copy on top. The area's two planes cut them.
function SwitchingPart({ children, position, rotation, colour, area }: PartProps & { area: BlueprintArea }) {
  const s = useStyle();
  const mesh = useRef<THREE.Mesh>(null);

  // The blueprint copy shares the part's shape. Its edge lines are plain 1-pixel lines (they stay crisp in the
  // low-resolution pixel canvas), drawn after the see-through faces so the blue does not tint them.
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m || Array.isArray(m.material)) return;
    m.material.clippingPlanes = [area.pixelPlane];
    if (area.layer === "pixel") return;
    const copy = new THREE.Mesh(m.geometry, area.material);
    const geometry = new THREE.EdgesGeometry(m.geometry, 20);
    const lines = new THREE.LineSegments(geometry, area.edgeMaterial);
    lines.renderOrder = 2;
    copy.raycast = () => {};
    lines.raycast = () => {};
    copy.add(lines);
    m.add(copy);
    return () => {
      m.remove(copy);
      geometry.dispose();
    };
  }, [area]);

  useFrame(() => {
    const m = mesh.current;
    if (m) m.castShadow = s.shadows && area.pixelVisible; // see-through blueprint casts no shadow
  });

  return (
    <mesh ref={mesh} position={position} rotation={rotation} castShadow={s.shadows} receiveShadow={s.shadows}>
      {children}
      <Material colour={colour} />
    </mesh>
  );
}

// Where the door sits along the left wall (z, metres). Exported so walking paths can head for it.
export const DOOR_Z = 1.0;

// Two cut-away walls with dark top caps, as in the reference image.
// `tile` splits the floor into square tiles of that size (metres), checked in two colours.
// `door` adds a door in the left wall, where agents leave.
export function Room({ tile, door }: { tile?: number; door?: boolean }) {
  return (
    <group>
      {tile ? <TiledFloor size={3} tile={tile} /> : (
        <Part position={[0, -0.05, 0]} colour="floor"><boxGeometry args={[3, 0.1, 3]} /></Part>
      )}
      <Part position={[0, 0.6, -1.55]} colour="wall"><boxGeometry args={[3.1, 1.2, 0.1]} /></Part>
      <Part position={[0, 1.23, -1.55]} colour="cap"><boxGeometry args={[3.14, 0.06, 0.14]} /></Part>
      <Part position={[-1.55, 0.6, 0]} colour="wall"><boxGeometry args={[0.1, 1.2, 3]} /></Part>
      <Part position={[-1.55, 1.23, 0]} colour="cap"><boxGeometry args={[0.14, 0.06, 3.14]} /></Part>
      {/* framed picture on the back wall */}
      <Part position={[0.6, 0.78, -1.49]} colour="cap"><boxGeometry args={[0.5, 0.36, 0.02]} /></Part>
      <Part position={[0.6, 0.78, -1.478]} colour="seat"><boxGeometry args={[0.42, 0.28, 0.01]} /></Part>
      {door && (
        <>
          <Part position={[-1.495, 0.5, DOOR_Z]} colour="cap"><boxGeometry args={[0.03, 1.0, 0.62]} /></Part>
          <Part position={[-1.475, 0.47, DOOR_Z]} colour="wood"><boxGeometry args={[0.03, 0.94, 0.54]} /></Part>
          <Part position={[-1.455, 0.48, DOOR_Z + 0.19]} colour="glow"><boxGeometry args={[0.02, 0.05, 0.05]} /></Part>
        </>
      )}
    </group>
  );
}

// A square floor made of tiles, so the blueprint effect can spread tile by tile.
function TiledFloor({ size, tile }: { size: number; tile: number }) {
  const count = Math.round(size / tile);
  const tiles: ReactNode[] = [];
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const x = -size / 2 + tile * (col + 0.5);
      const z = -size / 2 + tile * (row + 0.5);
      tiles.push(
        <Part key={`${row}-${col}`} position={[x, -0.05, z]} colour={(row + col) % 2 === 0 ? "floor" : "floorAlt"}>
          <boxGeometry args={[tile, 0.1, tile]} />
        </Part>,
      );
    }
  }
  return <group>{tiles}</group>;
}

export function Table() {
  const { segments } = useStyle();
  return (
    <group>
      <Part position={[0, 0.74, 0]} colour="wood"><cylinderGeometry args={[0.45, 0.45, 0.04, segments]} /></Part>
      <Part position={[0, 0.36, 0]} colour="metal"><cylinderGeometry args={[0.04, 0.04, 0.72, segments]} /></Part>
      <Part position={[0, 0.015, 0]} colour="metal"><cylinderGeometry args={[0.25, 0.25, 0.03, segments]} /></Part>
      <Part position={[0.15, 0.8, 0.1]} colour="cup"><cylinderGeometry args={[0.04, 0.035, 0.08, segments]} /></Part>
      <Part position={[-0.17, 0.8, -0.08]} colour="cup"><cylinderGeometry args={[0.04, 0.035, 0.08, segments]} /></Part>
    </group>
  );
}

// A chair facing +z at its own origin; rotate the group to turn it.
export function Chair({ position, turn }: { position: Vec3; turn: number }) {
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <Part position={[0, 0.45, 0]} colour="seat"><boxGeometry args={[0.42, 0.05, 0.42]} /></Part>
      <Part position={[0, 0.7, -0.19]} colour="seat"><boxGeometry args={[0.42, 0.45, 0.05]} /></Part>
      <Part position={[0, 0.22, 0]} colour="wood"><boxGeometry args={[0.06, 0.44, 0.06]} /></Part>
      <Part position={[0, 0.02, 0]} colour="wood"><boxGeometry args={[0.36, 0.04, 0.36]} /></Part>
    </group>
  );
}

export function PendantLamp() {
  const { segments } = useStyle();
  return (
    <group>
      <Part position={[0, 1.8, 0]} colour="metal"><cylinderGeometry args={[0.006, 0.006, 0.5, 6]} /></Part>
      <Part position={[0, 1.48, 0]} colour="metal"><coneGeometry args={[0.22, 0.2, segments, 1, true]} /></Part>
      <Part position={[0, 1.4, 0]} colour="glow"><sphereGeometry args={[0.06, segments, segments]} /></Part>
    </group>
  );
}

export function Plant({ position }: { position: Vec3 }) {
  const { segments } = useStyle();
  const detail = segments < 10 ? 0 : 1;
  return (
    <group position={position}>
      <Part position={[0, 0.175, 0]} colour="pot"><cylinderGeometry args={[0.18, 0.14, 0.35, segments]} /></Part>
      <Part position={[0, 0.65, 0]} colour="plant"><icosahedronGeometry args={[0.33, detail]} /></Part>
      <Part position={[0.12, 0.92, 0.06]} colour="plant"><icosahedronGeometry args={[0.2, detail]} /></Part>
    </group>
  );
}

// The one figure: a simple standing agent, the same build as the cafe staff will use.
// Built at its own origin, facing +z; the caller places and turns it.
export function Figure() {
  const { segments } = useStyle();
  return (
    <group>
      <Part position={[0, 0.2, 0]} colour="cap"><boxGeometry args={[0.26, 0.4, 0.16]} /></Part>
      <Part position={[0, 0.66, 0]} colour="shirt"><capsuleGeometry args={[0.16, 0.42, 4, segments]} /></Part>
      <Part position={[0, 1.13, 0]} colour="skin"><sphereGeometry args={[0.13, segments, segments]} /></Part>
      <Part position={[0, 1.18, -0.03]} colour="cap"><sphereGeometry args={[0.125, segments, segments]} /></Part>
    </group>
  );
}

export function Lights() {
  const s = useStyle();
  if (s.material === "unlit") return null;
  return (
    <>
      <hemisphereLight args={[s.palette.wall, s.palette.floor, s.ambient]} />
      <directionalLight
        position={[3, 6, 4]}
        intensity={s.light}
        color={s.lightColor ?? "#ffffff"}
        castShadow={s.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      {s.night && (
        <pointLight position={[0, 1.3, 0]} intensity={6} distance={5} color={s.palette.glow} castShadow />
      )}
    </>
  );
}
