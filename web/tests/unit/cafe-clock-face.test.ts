import test from "node:test";
import assert from "node:assert/strict";
import { SEGMENT_COUNT, VERTICES_PER_BOX, clockFaceVertexCount, segmentFirstVertex } from "../../lib/cafe/clockDigits.ts";
import { cafeClockHands, cafeClockHandsFrom, cafeClockText, cafeClockTextFrom, easternClock } from "../../lib/contracts/cafe.ts";

test("clock face: vertex count is (face boxes + 28) x 24", () => {
  assert.equal(SEGMENT_COUNT, 28);
  assert.equal(VERTICES_PER_BOX, 24);
  assert.equal(clockFaceVertexCount(9), (9 + 28) * 24);
});

test("clock face: segments are indexed one box after another, after the face boxes", () => {
  assert.equal(segmentFirstVertex(9, 0), 9 * 24);
  assert.equal(segmentFirstVertex(9, 27) + VERTICES_PER_BOX, clockFaceVertexCount(9));
});

test("clock: the From helpers agree with the Date helpers", () => {
  const date = new Date("2026-07-01T14:07:33Z");
  const eastern = easternClock(date);
  assert.equal(cafeClockTextFrom(eastern), cafeClockText(date));
  assert.deepEqual(cafeClockHandsFrom(eastern, true), cafeClockHands(date, true));
});
