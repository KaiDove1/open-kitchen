export const PIXEL_CAMERA = {
  target: [-3.0, 1.0, 1.4] as [number, number, number],
  position: [12.4, 18.1, 19.7] as [number, number, number],
  fov: 30,
  minDistance: 13,
  maxDistance: 40,
};

const LINE_TARGET: [number, number, number] = [-4.9, 0.9, 0.4];
const LINE_OFFSET: [number, number, number] = [12.2, 8.1, 8.0];

export const LINE_CAMERA = {
  target: LINE_TARGET,
  offset: LINE_OFFSET,
  position: [
    LINE_TARGET[0] + LINE_OFFSET[0],
    LINE_TARGET[1] + LINE_OFFSET[1],
    LINE_TARGET[2] + LINE_OFFSET[2],
  ] as [number, number, number],
  fitWidthMetres: 18.4,
  fitHeightMetres: 12.7,
  minZoom: 22,
  maxZoom: 140,
  minPolarAngle: 0.75,
  maxPolarAngle: 1.2,
  minAzimuthAngle: 0.4,
  maxAzimuthAngle: 1.55,
};
