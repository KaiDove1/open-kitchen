"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ArtStyle } from "@/app/styles/artStyles";
import { FLOOR } from "@/lib/cafe/layout";

const TILE = 1; // metres: polished 1 m tiles, so the 11 x 7 m floor is 77 tiles

// The cafe floor as 1 draw call instead of 77 (one per tile).
// "Instanced" means one mesh drawn many times, each copy with its own position (and colour).
// The floor is light grey polished tile, two greys that are close on purpose. Only the agents turn blueprint.

export function InstancedFloor({ style }: { style: ArtStyle }) {
  const pixelMesh = useRef<THREE.InstancedMesh>(null);

  const tiles = useMemo(() => {
    const cols = Math.round(FLOOR.width / TILE);
    const rows = Math.round(FLOOR.depth / TILE);
    const w = FLOOR.width / cols;
    const d = FLOOR.depth / rows;
    const list: { x: number; z: number; alt: boolean }[] = [];
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++)
        list.push({ x: -FLOOR.width / 2 + w * (col + 0.5), z: -FLOOR.depth / 2 + d * (row + 0.5), alt: (row + col) % 2 === 1 });
    return { list, w, d };
  }, []);
  const count = tiles.list.length;
  const geometry = useMemo(() => new THREE.BoxGeometry(tiles.w, FLOOR.thickness, tiles.d), [tiles]);

  // Start: every tile in its own colour.
  useLayoutEffect(() => {
    const px = pixelMesh.current;
    if (!px) return;
    const a = new THREE.Color(style.palette.floor);
    const b = new THREE.Color(style.palette.floorAlt ?? style.palette.floor);
    const m = new THREE.Matrix4();
    tiles.list.forEach((t, i) => {
      px.setMatrixAt(i, m.makeTranslation(t.x, -FLOOR.thickness / 2, t.z));
      px.setColorAt(i, t.alt ? b : a);
    });
    px.instanceMatrix.needsUpdate = true;
    if (px.instanceColor) px.instanceColor.needsUpdate = true;
  }, [style, tiles]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <instancedMesh ref={pixelMesh} args={[geometry, undefined, count]} receiveShadow={style.shadows} frustumCulled={false}>
      <meshStandardMaterial roughness={0.35} flatShading={style.material === "flat"} />
    </instancedMesh>
  );
}
