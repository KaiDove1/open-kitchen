// Walking along a fixed path of waypoints (docs/CAFE_VIEW.md section 4: fixed paths, not physics).
// Points are on the floor plan: x and z in metres. Pure functions, no three.js.

export type FloorPoint = { x: number; z: number };

// Total length of the path in metres.
export function pathLength(path: FloorPoint[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  }
  return total;
}

// Where you are after walking `distance` metres from the first point, and which way you face
// (heading in radians around the vertical axis, 0 = facing +z, the same as three.js rotation.y).
export function pointAlongPath(path: FloorPoint[], distance: number): FloorPoint & { heading: number } {
  let left = Math.max(0, distance);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    if (left <= length || i === path.length - 1) {
      const t = length === 0 ? 1 : Math.min(1, left / length);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading };
    }
    left -= length;
  }
  return { ...path[0], heading: 0 };
}

// Move `current` towards `target` by at most `step`. Used for walking out (target = path end) and back (target = 0).
export function moveTowards(current: number, target: number, step: number): number {
  if (current < target) return Math.min(target, current + step);
  if (current > target) return Math.max(target, current - step);
  return current;
}
