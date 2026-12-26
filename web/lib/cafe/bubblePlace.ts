export const BUBBLE_EDGE = 4;
export const BUBBLE_GAP_BELOW = 6;
export const BUBBLE_MAX_WIDTH = 320;
export const BUBBLE_ATTR = "data-cafe-bubble";

export type BubblePoint = { x: number; y: number };
export type BubbleSize = { width: number; height: number };
export type BubblePlace = { left: number; top: number; below: boolean };

export type BubbleRequest = {
  head: BubblePoint;
  feet: BubblePoint;
  bubble: BubbleSize;
  canvas: BubbleSize;
  preferBelow: boolean;
};

function clampInside(start: number, length: number, room: number): number {
  return Math.max(BUBBLE_EDGE, Math.min(start, room - BUBBLE_EDGE - length));
}

export function placeCafeBubble({ head, feet, bubble, canvas, preferBelow }: BubbleRequest): BubblePlace {
  const above = head.y - bubble.height;
  const under = feet.y + BUBBLE_GAP_BELOW;
  const fitsAbove = above >= BUBBLE_EDGE;
  const fitsUnder = under + bubble.height <= canvas.height - BUBBLE_EDGE;
  const below = preferBelow ? fitsUnder || !fitsAbove : !fitsAbove && fitsUnder;
  const anchorX = below ? feet.x : head.x;
  return {
    left: clampInside(anchorX - bubble.width / 2, bubble.width, canvas.width),
    top: clampInside(below ? under : above, bubble.height, canvas.height),
    below,
  };
}
