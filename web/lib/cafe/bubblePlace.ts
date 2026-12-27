export const BUBBLE_EDGE = 4;
export const BUBBLE_GAP_BELOW = 6;
export const BUBBLE_MAX_WIDTH = 320;
export const BUBBLE_ATTR = "data-cafe-bubble";
export const BUBBLE_SIGN_CLEAR = 2;
export const BUBBLE_TOUCH = 0.5;
export const BUBBLE_AVOID_WEIGHT = { sign: 100, wallMap: 100, robot: 10, board: 1 };

export type BubblePoint = { x: number; y: number };
export type BubbleSize = { width: number; height: number };
export type BubblePlace = { left: number; top: number; below: boolean };
export type BubbleBox = { left: number; top: number; width: number; height: number };
export type BubbleAvoid = BubbleBox & { weight: number };

export type BubbleSpeaker = { preferBelow: boolean; keepWallMapClear: boolean };

export type BubbleRequest = {
  head: BubblePoint;
  feet: BubblePoint;
  bubble: BubbleSize;
  canvas: BubbleSize;
  preferBelow: boolean;
  avoid?: readonly BubbleAvoid[];
};

function clampInside(start: number, length: number, room: number): number {
  return Math.max(BUBBLE_EDGE, Math.min(start, room - BUBBLE_EDGE - length));
}

function coveredScore(place: BubblePlace, bubble: BubbleSize, avoid: readonly BubbleAvoid[]): number {
  let score = 0;
  for (const box of avoid) {
    const across = Math.min(place.left + bubble.width, box.left + box.width) - Math.max(place.left, box.left);
    const down = Math.min(place.top + bubble.height, box.top + box.height) - Math.max(place.top, box.top);
    if (across > BUBBLE_TOUCH && down > BUBBLE_TOUCH) score += across * down * box.weight;
  }
  return score;
}

export function placeCafeBubble({ head, feet, bubble, canvas, preferBelow, avoid = [] }: BubbleRequest): BubblePlace {
  const above = head.y - bubble.height;
  const under = feet.y + BUBBLE_GAP_BELOW;
  const fitsAbove = above >= BUBBLE_EDGE;
  const fitsUnder = under + bubble.height <= canvas.height - BUBBLE_EDGE;
  const below = preferBelow ? fitsUnder || !fitsAbove : !fitsAbove && fitsUnder;

  const at = (left: number, top: number, hangs: boolean): BubblePlace => ({
    left: clampInside(left, bubble.width, canvas.width),
    top: clampInside(top, bubble.height, canvas.height),
    below: hangs,
  });
  const centred = (hangs: boolean) => (hangs ? feet.x : head.x) - bubble.width / 2;
  const row = (hangs: boolean) => (hangs ? under : above);

  const usual = at(centred(below), row(below), below);
  if (coveredScore(usual, bubble, avoid) === 0) return usual;

  const other = at(centred(!below), row(!below), !below);
  if (coveredScore(other, bubble, avoid) === 0) return other;

  const lefts = avoid.flatMap((box) => [box.left - bubble.width, box.left + box.width]);
  const tops = [above, under, ...avoid.flatMap((box) => [box.top - bubble.height, box.top + box.height])];
  const moved = (place: BubblePlace) => Math.abs(place.left - centred(place.below)) + Math.abs(place.top - row(place.below));
  const near = tops
    .flatMap((top) => [centred(top >= head.y), ...lefts].map((left) => at(left, top, top >= head.y)))
    .filter((place) => Math.abs(place.left - centred(place.below)) <= bubble.width)
    .sort((a, b) => moved(a) - moved(b));

  let best = usual;
  let bestScore = coveredScore(usual, bubble, avoid);
  for (const place of [other, ...near]) {
    const score = coveredScore(place, bubble, avoid);
    if (score < bestScore) {
      best = place;
      bestScore = score;
    }
    if (bestScore === 0) break;
  }
  return best;
}
