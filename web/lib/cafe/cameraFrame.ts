export const PIXEL_CAMERA = {
  target: [-1.5, 0.8, 2.4] as [number, number, number],
  position: [13.2, 17.1, 19.8] as [number, number, number],
  fov: 30,
  minDistance: 13,
  maxDistance: 40,
};

export const LINE_CAMERA = {
  target: [-2.2, 0.9, 2.0] as [number, number, number],
  fitWidthMetres: 18.4,
  fitHeightMetres: 12.2,
  minZoom: 22,
  maxZoom: 140,
  minPolarAngle: 0.75,
  maxPolarAngle: 1.2,
  minAzimuthAngle: 0.4,
  maxAzimuthAngle: 1.55,
};
