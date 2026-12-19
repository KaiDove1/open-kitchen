import test from "node:test";
import assert from "node:assert/strict";
import {
  CAFE_LINE_TINT,
  readCafeLineTint,
  toggleCafeLineTint,
  writeCafeLineTint,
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

test("line tint defaults to grey when storage is missing, invalid or blocked", () => {
  assert.equal(CAFE_LINE_TINT.defaultMode, "grey");
  assert.equal(readCafeLineTint(null), "grey");
  assert.equal(readCafeLineTint(memory()), "grey");
  assert.equal(readCafeLineTint(memory({ [CAFE_LINE_TINT.storageKey]: "neon" })), "grey");
  assert.equal(readCafeLineTint(throwing), "grey");
});

test("toggling the tint writes storage and flips the value", () => {
  const s = memory();
  const next = toggleCafeLineTint(readCafeLineTint(s));
  assert.equal(next, "colour");
  assert.equal(writeCafeLineTint(s, next), true);
  assert.equal(readCafeLineTint(s), "colour");
  assert.equal(toggleCafeLineTint("colour"), "grey");
  assert.equal(writeCafeLineTint(null, "colour"), false);
  assert.equal(writeCafeLineTint(throwing, "colour"), false);
});
