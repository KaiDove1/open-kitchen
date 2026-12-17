"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { hex, type Block } from "./block";
import type { ColourName } from "./colours";

// Draws a whole list of blocks with at most four instanced meshes (box / cylinder, solid / glass).
// "Instanced" means one shape drawn many times, each copy with its own place, size and colour,
// so the entire room costs a few draw calls instead of one per object.
// The room is always plain pixel look (no blueprint), so it does not need the shared `Part`.

type Kind = { shape: Block["shape"]; glass: boolean };

export type Tint = Partial<Record<ColourName, string>>;

function Group({ kind, blocks, shadows, lit, tint }: { kind: Kind; blocks: Block[]; shadows: boolean; lit: number; tint?: Tint }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(
    () => (kind.shape === "box" ? new THREE.BoxGeometry(1, 1, 1) : new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
    [kind.shape],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, "YXZ");
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const colour = new THREE.Color();
    blocks.forEach((b, i) => {
      euler.set(b.tilt, b.turn, b.roll);
      quat.setFromEuler(euler);
      pos.set(...b.at);
      scale.set(...b.size);
      m.setMatrixAt(i, matrix.compose(pos, quat, scale));
      m.setColorAt(i, colour.set(tint?.[b.colour] ?? hex(b.colour)));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [blocks, tint]);

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, blocks.length]}
      castShadow={shadows && !kind.glass}
      receiveShadow={shadows && !kind.glass}
      frustumCulled={false}
      renderOrder={kind.glass ? 1 : 0}
    >
      <meshStandardMaterial roughness={0.85} emissive="#ffd866" emissiveIntensity={lit} flatShading transparent={kind.glass} opacity={kind.glass ? 0.3 : 1} depthWrite={!kind.glass} />
    </instancedMesh>
  );
}

export function Blocks({ blocks, shadows = true, lit = 0, tint }: { blocks: Block[]; shadows?: boolean; lit?: number; tint?: Tint }) {
  const groups = useMemo(() => {
    const kinds: Kind[] = [
      { shape: "box", glass: false }, { shape: "cyl", glass: false },
      { shape: "box", glass: true }, { shape: "cyl", glass: true },
    ];
    return kinds
      .map((kind) => ({ kind, blocks: blocks.filter((b) => b.shape === kind.shape && b.glass === kind.glass) }))
      .filter((g) => g.blocks.length > 0);
  }, [blocks]);
  return (
    <group>
      {groups.map((g) => (
        <Group key={`${g.kind.shape}-${g.kind.glass}-${g.blocks.length}`} kind={g.kind} blocks={g.blocks} shadows={shadows} lit={lit} tint={tint} />
      ))}
    </group>
  );
}
