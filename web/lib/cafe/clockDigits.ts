export const DIGIT = { width: 0.07, height: 0.12, thickness: 0.024 } as const;
export const DIGIT_CENTRES = [-0.2, -0.115, 0.115, 0.2] as const;
export const COLON = { x: 0, offsets: [0.03, -0.03], size: 0.022 } as const;

export type Segment = { x: number; y: number; width: number; height: number };

const SEGMENTS_PER_DIGIT = 7;
const HALF_HEIGHT = DIGIT.height / 2;
const VERTICAL_LENGTH = HALF_HEIGHT - DIGIT.thickness * 1.5;
const VERTICAL_Y = (HALF_HEIGHT - DIGIT.thickness / 2) / 2;
const SIDE_X = DIGIT.width / 2 - DIGIT.thickness / 2;

const across = (y: number) => ({ x: 0, y, width: DIGIT.width, height: DIGIT.thickness });
const upright = (x: number, y: number) => ({ x, y, width: DIGIT.thickness, height: VERTICAL_LENGTH });

const DIGIT_SEGMENTS: Segment[] = [
  across(HALF_HEIGHT - DIGIT.thickness / 2),
  upright(SIDE_X, VERTICAL_Y),
  upright(SIDE_X, -VERTICAL_Y),
  across(-HALF_HEIGHT + DIGIT.thickness / 2),
  upright(-SIDE_X, -VERTICAL_Y),
  upright(-SIDE_X, VERTICAL_Y),
  across(0),
];

const LIT: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

export const SEGMENT_COUNT = DIGIT_CENTRES.length * SEGMENTS_PER_DIGIT;

export const SEGMENTS: Segment[] = DIGIT_CENTRES.flatMap((centre) => DIGIT_SEGMENTS.map((s) => ({ ...s, x: s.x + centre })));

export function litSegments(text: string): boolean[] {
  const digits = text.replace(":", "").split("");
  return DIGIT_CENTRES.flatMap((_, i) => {
    const lit = LIT[digits[i]] ?? "";
    return "abcdefg".split("").map((name) => lit.includes(name));
  });
}

export const VERTICES_PER_BOX = 24;

export function clockFaceVertexCount(faceBoxes: number): number {
  return (faceBoxes + SEGMENT_COUNT) * VERTICES_PER_BOX;
}

export function segmentFirstVertex(faceBoxes: number, slot: number): number {
  return (faceBoxes + slot) * VERTICES_PER_BOX;
}
