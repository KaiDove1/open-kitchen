import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hex, type Vec3 } from "./block";
import type { ColourName } from "./colours";

export type Bit = {
  shape: "box" | "cyl";
  at: Vec3;
  size: Vec3;
  colour: ColourName;
  turn?: number;
  tilt?: number;
  roll?: number;
};

export const box = (at: Vec3, size: Vec3, colour: ColourName, roll = 0, tilt = 0): Bit => ({ shape: "box", at, size, colour, roll, tilt });
export const cyl = (at: Vec3, size: Vec3, colour: ColourName): Bit => ({ shape: "cyl", at, size, colour });

const matrix = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const paint = new THREE.Color();

function bitGeometry(bit: Bit): THREE.BufferGeometry {
  const g = bit.shape === "box" ? new THREE.BoxGeometry(1, 1, 1) : new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  euler.set(bit.tilt ?? 0, bit.turn ?? 0, bit.roll ?? 0);
  quat.setFromEuler(euler);
  g.applyMatrix4(matrix.compose(new THREE.Vector3(...bit.at), quat, new THREE.Vector3(...bit.size)));
  paint.set(hex(bit.colour));
  const count = g.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) paint.toArray(colours, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return g;
}

export function bitsGeometry(bits: Bit[]): THREE.BufferGeometry {
  const parts = bits.map(bitGeometry);
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  if (!merged) throw new Error("bitsGeometry needs at least one bit");
  merged.computeBoundingBox();
  return merged;
}

export const propMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
