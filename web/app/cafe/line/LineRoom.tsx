"use client";

import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { buildCafeParts } from "../room/coffeeShop";
import { LINE_STYLE, type LineMode } from "@/lib/cafe/lineStyle";
import { CAFE_LINE_TINT, type CafeLineTint } from "@/lib/contracts/cafeLook";
import { applyTint, buildGroundShadow, buildRoomParts, dotColours, dotTexture, floorGridSegments, gridSegments, sampleSurface, softSquareTexture } from "./lineGeometry";
import { HOTSPOTS, type Hotspot } from "./hotspots";

const DAY = LINE_STYLE.day;
const NIGHT = LINE_STYLE.night;
const SHADOW = LINE_STYLE.depth.groundShadow;
const FLOOR_GRID = LINE_STYLE.depth.floorGrid;
const ROOM_DOT_DENSITY = 330;
const DOT_SNAP = 0.07;

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitEdges = new THREE.EdgesGeometry(unitBox);

export function useRoomParts(withTools = false) {
  return useMemo(() => {
    const parts = buildCafeParts({ withFloor: true });
    const roomBlocks = [...parts.blocks, ...parts.shades, ...parts.bulbs, ...(withTools ? parts.tools : [])];
    const built = buildRoomParts(roomBlocks, 0, { outside: new Set(parts.tools) });
    const shadow = buildGroundShadow(roomBlocks);
    const floorGrid = new THREE.BufferGeometry();
    floorGrid.setAttribute("position", new THREE.BufferAttribute(floorGridSegments(), 3));
    const far = buildRoomParts([...parts.backdrop, ...parts.backdropBulbs], LINE_STYLE.backdropFade, {
      outside: "all",
      colourFade: LINE_STYLE.colour.outsideBackdropFade,
    });
    const sampled = sampleSurface(built.solid, ROOM_DOT_DENSITY, 11, [1, 0.8, 1], undefined, DOT_SNAP);
    const farSampled = sampleSurface(far.solid, 70, 12, [1, 0.8, 1], undefined, DOT_SNAP * 2);
    const farDots = new THREE.BufferGeometry();
    farDots.setAttribute("position", new THREE.BufferAttribute(farSampled.positions, 3));
    farDots.setAttribute("color", new THREE.BufferAttribute(dotColours(farSampled.shades, NIGHT.dot, 0.4), 3));
    const dots = new THREE.BufferGeometry();
    dots.setAttribute("position", new THREE.BufferAttribute(sampled.positions, 3));
    dots.setAttribute("color", new THREE.BufferAttribute(dotColours(sampled.shades, NIGHT.dot, 1.15), 3));
    const grid = new THREE.BufferGeometry();
    grid.setAttribute("position", new THREE.BufferAttribute(gridSegments(), 3));
    return { ...built, far, dots, farDots, grid, shadow, floorGrid };
  }, [withTools]);
}

type Props = {
  mode: LineMode;
  hovered: string | null;
  onHover: (id: string | null) => void;
  onToggle: () => void;
  withTools?: boolean;
  tint?: CafeLineTint;
};

export function LineRoom({ mode, hovered, onHover, onToggle, withTools = false, tint = CAFE_LINE_TINT.defaultMode }: Props) {
  const parts = useRoomParts(withTools);
  const texture = useMemo(() => dotTexture(), []);
  const shadowTexture = useMemo(() => softSquareTexture(), []);
  useLayoutEffect(() => {
    applyTint(parts, tint);
    applyTint(parts.far, tint);
  }, [parts, tint]);
  useEffect(() => () => {
    parts.solid.dispose();
    parts.glass?.dispose();
    parts.edges.dispose();
    parts.dots.dispose();
    parts.grid.dispose();
    parts.farDots.dispose();
    parts.far.solid.dispose();
    parts.far.glass?.dispose();
    parts.far.edges.dispose();
    parts.shadow?.dispose();
    parts.floorGrid.dispose();
    texture.dispose();
    shadowTexture.dispose();
  }, [parts, texture, shadowTexture]);

  const active = HOTSPOTS.find((h) => h.id === hovered) ?? null;
  const accent = mode === "day" ? LINE_STYLE.accent : NIGHT.accent;

  return (
    <group>
      <group visible={mode === "day"}>
        <mesh geometry={parts.solid}>
          <meshBasicMaterial vertexColors />
        </mesh>
        {parts.glass && (
          <mesh geometry={parts.glass} renderOrder={2}>
            <meshBasicMaterial vertexColors transparent opacity={DAY.glassOpacity} depthWrite={false} />
          </mesh>
        )}
        <lineSegments geometry={parts.edges}>
          <lineBasicMaterial color={DAY.edge} />
        </lineSegments>
        <lineSegments geometry={parts.floorGrid} raycast={() => null}>
          <lineBasicMaterial color={FLOOR_GRID.colour} transparent opacity={FLOOR_GRID.opacity} depthWrite={false} />
        </lineSegments>
        {parts.shadow && (
          <mesh geometry={parts.shadow} renderOrder={1} raycast={() => null}>
            <meshBasicMaterial
              color="#000000" map={shadowTexture} transparent opacity={SHADOW.opacity} depthWrite={false}
              side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2}
            />
          </mesh>
        )}
        <mesh geometry={parts.far.solid}>
          <meshBasicMaterial vertexColors />
        </mesh>
        <lineSegments geometry={parts.far.edges}>
          <lineBasicMaterial color={DAY.edgeFar} />
        </lineSegments>
      </group>
      <group visible={mode === "night"}>
        <points geometry={parts.dots}>
          <pointsMaterial vertexColors size={NIGHT.dotSize} sizeAttenuation={false} map={texture} alphaTest={0.3} transparent depthWrite={false} />
        </points>
        <points geometry={parts.farDots}>
          <pointsMaterial vertexColors size={NIGHT.dotSize} sizeAttenuation={false} map={texture} alphaTest={0.3} transparent depthWrite={false} />
        </points>
        <lineSegments geometry={parts.edges}>
          <lineBasicMaterial color={NIGHT.edge} transparent opacity={0.55} />
        </lineSegments>
        <lineSegments geometry={parts.grid}>
          <lineBasicMaterial color={NIGHT.grid} transparent opacity={0.9} />
        </lineSegments>
      </group>
      {HOTSPOTS.map((h) => (
        <HotspotHit key={h.id} hotspot={h} onHover={onHover} onToggle={onToggle} />
      ))}
      {active && <Highlight hotspot={active} accent={accent} mode={mode} />}
    </group>
  );
}

function HotspotHit({ hotspot, onHover, onToggle }: { hotspot: Hotspot; onHover: Props["onHover"]; onToggle: () => void }) {
  return (
    <mesh
      position={hotspot.centre}
      scale={hotspot.size}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(hotspot.id);
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        if (!hotspot.toggle) return;
        e.stopPropagation();
        onToggle();
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}

function Highlight({ hotspot, accent, mode }: { hotspot: Hotspot; accent: string; mode: LineMode }) {
  const pad = 0.04;
  const size = hotspot.size.map((s) => s + pad) as [number, number, number];
  return (
    <group position={hotspot.centre} scale={size} renderOrder={5}>
      <mesh geometry={unitBox}>
        <meshBasicMaterial color={accent} transparent opacity={mode === "day" ? LINE_STYLE.day.accentFillOpacity : 0.16} depthWrite={false} />
      </mesh>
      <lineSegments geometry={unitEdges}>
        <lineBasicMaterial color={accent} depthTest={false} />
      </lineSegments>
    </group>
  );
}
