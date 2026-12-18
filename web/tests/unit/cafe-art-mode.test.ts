import test from "node:test";
import assert from "node:assert/strict";
import {
  CAFE_ART,
  parseCafeArtParam,
  readCafeArtMode,
  toggleCafeArtMode,
  writeCafeArtMode,
} from "../../lib/contracts/cafeLook.ts";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const throwing = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

test("art mode defaults to line when storage is missing, empty, invalid or blocked", () => {
  assert.equal(CAFE_ART.defaultMode, "line");
  assert.equal(readCafeArtMode(null), "line");
  assert.equal(readCafeArtMode(memory()), "line");
  assert.equal(readCafeArtMode(memory({ [CAFE_ART.storageKey]: "voxel" })), "line");
  assert.equal(readCafeArtMode(throwing), "line");
});

test("art mode reads a stored choice and the override wins", () => {
  const stored = memory({ [CAFE_ART.storageKey]: "pixel" });
  assert.equal(readCafeArtMode(stored), "pixel");
  assert.equal(readCafeArtMode(stored, "line"), "line");
  assert.equal(readCafeArtMode(memory(), "pixel"), "pixel");
});

test("toggling writes storage and flips the mode", () => {
  const s = memory();
  const next = toggleCafeArtMode(readCafeArtMode(s));
  assert.equal(next, "pixel");
  assert.equal(writeCafeArtMode(s, next), true);
  assert.equal(readCafeArtMode(s), "pixel");
  assert.equal(toggleCafeArtMode("pixel"), "line");
  assert.equal(writeCafeArtMode(null, "pixel"), false);
  assert.equal(writeCafeArtMode(throwing, "pixel"), false);
});

test("the art URL param accepts only line or pixel", () => {
  assert.equal(parseCafeArtParam("line"), "line");
  assert.equal(parseCafeArtParam("pixel"), "pixel");
  assert.equal(parseCafeArtParam("Pixel"), null);
  assert.equal(parseCafeArtParam(""), null);
  assert.equal(parseCafeArtParam(null), null);
  assert.equal(parseCafeArtParam(undefined), null);
});
