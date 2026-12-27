import * as THREE from "three";
import { BUBBLE_AVOID_WEIGHT, BUBBLE_SIGN_CLEAR, type BubbleAvoid, type BubblePoint, type BubbleSize } from "@/lib/cafe/bubblePlace";
import { MISSION_BOARD, TOOL_BUILDING_SITES, WALL_MAP, type Vec3 } from "@/lib/cafe/layout";
import { CAFE_BUILDING_IDS } from "@/lib/contracts/cafe";

const ROBOT_WIDTH_PER_HEIGHT = 0.5;
const point = new THREE.Vector3();

function onScreen([x, y, z]: Readonly<Vec3>, camera: THREE.Camera, canvas: BubbleSize): BubblePoint {
  point.set(x, y, z).project(camera);
  return { x: ((point.x + 1) / 2) * canvas.width, y: ((1 - point.y) / 2) * canvas.height };
}

function around(corners: Vec3[], camera: THREE.Camera, canvas: BubbleSize, weight: number): BubbleAvoid {
  const seen = corners.map((corner) => onScreen(corner, camera, canvas));
  const left = Math.min(...seen.map((p) => p.x));
  const top = Math.min(...seen.map((p) => p.y));
  return { left, top, width: Math.max(...seen.map((p) => p.x)) - left, height: Math.max(...seen.map((p) => p.y)) - top, weight };
}

function panelCorners([x, y, z]: Vec3, width: number, height: number): Vec3[] {
  return [-1, 1].flatMap((across) => [-1, 1].map((up): Vec3 => [x + (across * width) / 2, y + (up * height) / 2, z]));
}

export function bubbleKeepClear(
  node: HTMLElement,
  head: BubblePoint,
  feet: BubblePoint,
  camera: THREE.Camera,
  canvas: BubbleSize,
  keepWallMapClear: boolean,
): BubbleAvoid[] {
  const boxes: BubbleAvoid[] = [];
  for (const id of CAFE_BUILDING_IDS) {
    const sign = node.parentElement?.querySelector<HTMLElement>(`[data-building="${id}"]`);
    if (!sign) continue;
    const centre = onScreen(TOOL_BUILDING_SITES[id].sign, camera, canvas);
    const width = sign.offsetWidth + 2 * BUBBLE_SIGN_CLEAR;
    const height = sign.offsetHeight + 2 * BUBBLE_SIGN_CLEAR;
    boxes.push({ left: centre.x - width / 2, top: centre.y - height / 2, width, height, weight: BUBBLE_AVOID_WEIGHT.sign });
  }
  const tall = Math.max(0, feet.y - head.y);
  const wide = tall * ROBOT_WIDTH_PER_HEIGHT;
  boxes.push({ left: (head.x + feet.x - wide) / 2, top: head.y, width: wide, height: tall, weight: BUBBLE_AVOID_WEIGHT.robot });
  const board = MISSION_BOARD.case;
  boxes.push(around(panelCorners(board.centre, board.width, board.height), camera, canvas, BUBBLE_AVOID_WEIGHT.board));
  if (keepWallMapClear) {
    boxes.push(around(panelCorners(WALL_MAP.centre, WALL_MAP.width, WALL_MAP.height), camera, canvas, BUBBLE_AVOID_WEIGHT.wallMap));
  }
  return boxes;
}
