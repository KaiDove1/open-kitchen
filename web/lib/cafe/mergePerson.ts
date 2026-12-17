import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Part, Shape } from "@/lib/cafe/characterStyles";

const SOURCE: Record<Shape, () => THREE.BufferGeometry> = {
  b: () => new THREE.BoxGeometry(1, 1, 1),
  s: () => new THREE.SphereGeometry(0.5, 10, 8),
  c: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  k: () => new THREE.ConeGeometry(0.5, 1, 6),
};

export function mergePerson(parts: Part[]): THREE.BufferGeometry {
  const colour = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pieces = parts.map((part) => {
    const g = SOURCE[part.s]().toNonIndexed();
    g.deleteAttribute("uv");
    quat.setFromEuler(new THREE.Euler(...(part.r ?? [0, 0, 0])));
    matrix.compose(new THREE.Vector3(...part.p), quat, new THREE.Vector3(...part.z));
    g.applyMatrix4(matrix);
    colour.set(part.c);
    const n = g.getAttribute("position").count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colour.toArray(rgb, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    return g;
  });
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((g) => g.dispose());
  return merged;
}
