"use client";

// The "realistic blueprint" look of an agent: crisp drawing lines at full screen resolution, drawn by a second,
// transparent canvas laid over the pixel canvas (see PrototypeCanvas). Nothing here is pixelated.
//
// What a part gets (all clipped by the same moving plane that splits pixel from blueprint):
//  1. hidden:   dashed pale lines for edges (drawn first, so the solid layers sit on top of them)
//  2. depth:    the figure's own depth, written without colour, so only its nearest surface gets blue and solid lines
//  3. faces:    see-through blue with a fine grid (shader, fixed to the figure, anti-aliased)
//  4. ink:      a thin outline around the silhouette (the "inverted hull" trick: the back faces pushed out by 1.5 px)
//  5. edges:    solid white lines on sharp edges (box edges, cylinder rims)
// Draw order is set with `renderOrder` (hidden 0, depth 1, faces 2, ink and edges 4).

import * as THREE from "three";
import type { BlueprintArea } from "@/app/styles/CornerScene";
import type { Cut } from "@/lib/cafe/blueprint";

const LINE = "#f2f9ff"; // white drafting ink, a touch of cyan
const FAINT = "#9fd2ff"; // construction lines
const FACE_OPACITY = 0.74;
const FACE_COLOUR = "#1e4f9c"; // blueprint blue, deeper than the pixel-canvas blueprint so the room behind does not turn it grey
const INK_PX = 1.5; // silhouette line width in CSS pixels
const CREASE_DEG = 35; // edges sharper than this get a solid line

export type Draft = {
  area: BlueprintArea;
  extras: THREE.Group; // construction lines; put it at the figure's feet, not turned
  figureInverse: { value: THREE.Matrix4 };
  setFigure: (matrixWorld: THREE.Matrix4) => void;
  setSize: (width: number, height: number) => void;
  setLook: (fade: number, hum: number) => void;
  dispose: () => void;
};

// Grid and silhouette shaders are small edits of three's own MeshBasicMaterial shader.
function gridFaces(inv: { value: THREE.Matrix4 }, plane: THREE.Plane) {
  const m = new THREE.MeshBasicMaterial({
    color: FACE_COLOUR, transparent: true, opacity: FACE_OPACITY, depthWrite: false, clippingPlanes: [plane],
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uInv = inv;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vWP;\nvoid main() {")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform mat4 uInv;\nvarying vec3 vWP;\nvoid main() {")
      .replace("#include <opaque_fragment>", `
        vec3 q = (uInv * vec4(vWP, 1.0)).xyz;
        vec3 c = q / 0.06;                                   // fine grid: 6 cm
        vec3 d = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), vec3(1e-4));
        float minor = 1.0 - clamp(min(min(d.x, d.y), d.z), 0.0, 1.0);
        float cy = q.y / 0.3;                                // level lines every 30 cm
        float major = 1.0 - clamp(abs(fract(cy - 0.5) - 0.5) / max(fwidth(cy), 1e-4), 0.0, 1.0);
        float k = clamp(minor * 0.22 + major * 0.45, 0.0, 0.7);
        outgoingLight = mix(outgoingLight, vec3(0.78, 0.92, 1.0), k);
        diffuseColor.a = max(diffuseColor.a, k * 0.9 * opacity / ${FACE_OPACITY.toFixed(2)});
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "draft-grid";
  return m;
}

function inkMaterial(thick: { value: THREE.Vector2 }, plane: THREE.Plane) {
  const m = new THREE.MeshBasicMaterial({
    color: LINE, side: THREE.BackSide, transparent: true, clippingPlanes: [plane],
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uThick = thick;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "uniform vec2 uThick;\nvoid main() {")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec2 nc = (projectionMatrix * vec4(normalMatrix * normal, 0.0)).xy;
        gl_Position.xy += normalize(nc + vec2(1e-5)) * uThick * gl_Position.w;`,
      );
  };
  m.customProgramCacheKey = () => "draft-ink";
  return m;
}

export function makeDraft(cut: Cut): Draft {
  const bluePlane = new THREE.Plane();
  const pixelPlane = new THREE.Plane();
  const figureInverse = { value: new THREE.Matrix4() };
  const thick = { value: new THREE.Vector2(0.003, 0.003) };

  const faces = gridFaces(figureInverse, bluePlane);
  const depth = new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true,
    polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: [bluePlane],
  });
  const ink = inkMaterial(thick, bluePlane);
  const edges = new THREE.LineBasicMaterial({ color: LINE, transparent: true, clippingPlanes: [bluePlane] });
  const hidden = new THREE.LineDashedMaterial({
    color: FAINT, transparent: true, opacity: 0.75, dashSize: 0.035, gapSize: 0.025, clippingPlanes: [bluePlane],
  });
  const faint = new THREE.LineDashedMaterial({
    color: FAINT, transparent: true, opacity: 0.8, dashSize: 0.09, gapSize: 0.03, clippingPlanes: [bluePlane],
  });
  const solid = new THREE.LineBasicMaterial({ color: LINE, transparent: true, opacity: 0.9, clippingPlanes: [bluePlane] });

  const area: BlueprintArea = {
    material: faces,
    edgeMaterial: edges,
    pixelPlane,
    bluePlane,
    pixelVisible: false,
    layer: "blueprint",
    decorate(mesh) {
      const g = mesh.geometry;
      const crease = new THREE.EdgesGeometry(g, CREASE_DEG);
      const added: THREE.Object3D[] = [];
      const add = (o: THREE.Object3D, order: number) => {
        o.renderOrder = order;
        o.raycast = () => {};
        mesh.add(o);
        added.push(o);
      };
      const dashed = new THREE.LineSegments(crease, hidden);
      dashed.computeLineDistances();
      add(dashed, 0);
      add(new THREE.Mesh(g, depth), 1);
      add(new THREE.Mesh(g, ink), 4);
      add(new THREE.LineSegments(crease, edges), 4);
      return () => {
        added.forEach((o) => mesh.remove(o));
        crease.dispose();
      };
    },
  };
  area.pixelPlane.set(new THREE.Vector3(...cut.pixel.n), cut.pixel.c);
  area.bluePlane.set(new THREE.Vector3(...cut.blueprint.n), cut.blueprint.c);

  // Construction lines around the figure: centre line, footprint, and a height dimension to its right (screen right).
  const extras = new THREE.Group();
  const r = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2); // screen right on the floor
  const at = (d: number, y: number) => r.clone().multiplyScalar(d).setY(y);
  const tick = (a: THREE.Vector3, b: THREE.Vector3) => [a, b];
  const H = 1.3;
  const D = 0.44;
  const dashedPts: THREE.Vector3[] = [
    new THREE.Vector3(0, -0.04, 0), new THREE.Vector3(0, 1.5, 0), // centre line
    ...tick(at(0.2, 0.002), at(D + 0.06, 0.002)), // extension line, floor
    ...tick(at(0.2, H), at(D + 0.06, H)), // extension line, top
  ];
  const solidPts: THREE.Vector3[] = [
    at(D, 0.002), at(D, H), // dimension line
    ...tick(at(D - 0.04, 0.002 - 0.04), at(D + 0.04, 0.002 + 0.04)), // slashes at the ends
    ...tick(at(D - 0.04, H - 0.04), at(D + 0.04, H + 0.04)),
  ];
  const ring: THREE.Vector3[] = [];
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    ring.push(new THREE.Vector3(Math.cos(a0) * 0.3, 0.004, Math.sin(a0) * 0.3), new THREE.Vector3(Math.cos(a1) * 0.3, 0.004, Math.sin(a1) * 0.3));
  }
  solidPts.push(
    ...ring,
    new THREE.Vector3(-0.38, 0.004, 0), new THREE.Vector3(-0.24, 0.004, 0), // small cross marks outside the footprint
    new THREE.Vector3(0.24, 0.004, 0), new THREE.Vector3(0.38, 0.004, 0),
    new THREE.Vector3(0, 0.004, -0.38), new THREE.Vector3(0, 0.004, -0.24),
    new THREE.Vector3(0, 0.004, 0.24), new THREE.Vector3(0, 0.004, 0.38),
  );
  const dashedGeo = new THREE.BufferGeometry().setFromPoints(dashedPts);
  const solidGeo = new THREE.BufferGeometry().setFromPoints(solidPts);
  const dashedLines = new THREE.LineSegments(dashedGeo, faint);
  dashedLines.computeLineDistances();
  const solidLines = new THREE.LineSegments(solidGeo, solid);
  [dashedLines, solidLines].forEach((l) => { l.renderOrder = 1; l.raycast = () => {}; extras.add(l); });

  const materials = [faces, depth, ink, edges, hidden, faint, solid];
  return {
    area,
    extras,
    figureInverse,
    setFigure: (m) => figureInverse.value.copy(m).invert(),
    setSize: (w, h) => thick.value.set((2 * INK_PX) / w, (2 * INK_PX) / h),
    setLook(fade, hum) {
      faces.opacity = FACE_OPACITY * fade;
      edges.opacity = fade * hum;
      ink.opacity = fade * hum;
      solid.opacity = 0.9 * fade * hum;
      hidden.opacity = 0.75 * fade;
      faint.opacity = 0.8 * fade;
    },
    dispose() {
      materials.forEach((m) => m.dispose());
      dashedGeo.dispose();
      solidGeo.dispose();
    },
  };
}
