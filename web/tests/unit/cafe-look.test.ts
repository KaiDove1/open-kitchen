import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { CAFE_APPEARANCE } from "../../lib/cafe/appearance.ts";
import { figureKey } from "../../lib/cafe/figureSpec.ts";
import { CAFE_ROLES } from "../../lib/contracts/cafe.ts";
import {
  CAFE_LIGHTING,
  CAFE_LOOK,
  CAFE_LOOK_FIELDS,
  CAFE_LOOK_OPTIONS,
  mergeCafeAppearance,
  parseCafeAppearanceOverrides,
  readCafeAppearanceOverrides,
  readCafeLighting,
  resetCafeLook,
  setCafeLookField,
  toggleCafeLighting,
  writeCafeAppearanceOverrides,
  writeCafeLighting,
  type CafeAppearance,
  type CafeLookStorage,
} from "../../lib/contracts/cafeLook.ts";

const memory = (initial: Record<string, string> = {}): CafeLookStorage & { data: Record<string, string> } => {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
};
const throwing: CafeLookStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

test("lighting: missing, wrong and throwing storage give day; a saved value comes back", () => {
  assert.equal(readCafeLighting(null), "day");
  assert.equal(readCafeLighting(undefined), "day");
  assert.equal(readCafeLighting(memory()), "day");
  assert.equal(readCafeLighting(memory({ [CAFE_LIGHTING.storageKey]: "dusk" })), "day");
  assert.equal(readCafeLighting(memory({ [CAFE_LIGHTING.storageKey]: "night" })), "night");
  assert.equal(readCafeLighting(memory({ [CAFE_LIGHTING.storageKey]: "day" })), "day");
  assert.equal(readCafeLighting(throwing), "day");
});

test("lighting: write saves, returns false without throwing when storage is missing or blocked, toggle flips", () => {
  const s = memory();
  assert.equal(writeCafeLighting(s, "night"), true);
  assert.equal(s.data[CAFE_LIGHTING.storageKey], "night");
  assert.equal(writeCafeLighting(null, "night"), false);
  assert.equal(writeCafeLighting(throwing, "night"), false);
  assert.equal(toggleCafeLighting("day"), "night");
  assert.equal(toggleCafeLighting("night"), "day");
});

test("CAFE_APPEARANCE: all 10 roles, every value is in its option list, no two roles are equal", () => {
  assert.equal(CAFE_ROLES.length, 10);
  assert.deepEqual(Object.keys(CAFE_APPEARANCE).sort(), [...CAFE_ROLES].sort());
  for (const role of CAFE_ROLES) {
    for (const field of CAFE_LOOK_FIELDS) {
      const options = CAFE_LOOK_OPTIONS[field] as readonly string[];
      assert.ok(options.includes(CAFE_APPEARANCE[role][field]), `${role}.${field}`);
    }
    assert.deepEqual(Object.keys(CAFE_APPEARANCE[role]).sort(), [...CAFE_LOOK_FIELDS].sort());
  }
  const seen = new Set(CAFE_ROLES.map((r) => JSON.stringify(CAFE_APPEARANCE[r])));
  assert.equal(seen.size, CAFE_ROLES.length);
});

test("CAFE_APPEARANCE is deterministic: a fixed table with no randomness or clock", () => {
  const source = readFileSync(new URL("../../lib/cafe/appearance.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /Math\.random|Date\.now|new Date|performance\.now/);
  assert.deepEqual(structuredClone(CAFE_APPEARANCE), CAFE_APPEARANCE);
});

test("figureKey differs whenever any one field differs, and with the style", () => {
  const base: CafeAppearance = CAFE_APPEARANCE.manager;
  const baseKey = figureKey(base, null);
  const keys = new Set([baseKey]);
  for (const field of CAFE_LOOK_FIELDS) {
    const other = (CAFE_LOOK_OPTIONS[field] as readonly string[]).find((o) => o !== base[field])!;
    const key = figureKey({ ...base, [field]: other } as CafeAppearance, null);
    assert.notEqual(key, baseKey, field);
    keys.add(key);
  }
  assert.equal(keys.size, CAFE_LOOK_FIELDS.length + 1);
  assert.notEqual(figureKey(base, 3), baseKey);
  assert.notEqual(figureKey(base, 3), figureKey(base, 4));
  assert.equal(figureKey(base, null), baseKey);
});

test("parseCafeAppearanceOverrides drops bad shapes, unknown roles, unknown fields and unknown values", () => {
  assert.deepEqual(parseCafeAppearanceOverrides(null), {});
  assert.deepEqual(parseCafeAppearanceOverrides("text"), {});
  assert.deepEqual(parseCafeAppearanceOverrides(42), {});
  assert.deepEqual(parseCafeAppearanceOverrides([]), {});
  assert.deepEqual(parseCafeAppearanceOverrides({ manager: null, scout_1: [], scout_2: "x" }), {});
  assert.deepEqual(parseCafeAppearanceOverrides({ chef: { hairStyle: "bun" } }), {});
  assert.deepEqual(parseCafeAppearanceOverrides({ manager: { hairStyle: "mohawk", outfitColour: "teal", wings: "big" } }), {
    manager: { outfitColour: "teal" },
  });
  assert.deepEqual(parseCafeAppearanceOverrides({ manager: { hairStyle: 7 } }), {});
});

test("read: bad JSON, empty and throwing storage give {}; a good value round-trips", () => {
  assert.deepEqual(readCafeAppearanceOverrides(null), {});
  assert.deepEqual(readCafeAppearanceOverrides(memory()), {});
  assert.deepEqual(readCafeAppearanceOverrides(memory({ [CAFE_LOOK.storageKey]: "{not json" })), {});
  assert.deepEqual(readCafeAppearanceOverrides(memory({ [CAFE_LOOK.storageKey]: "null" })), {});
  assert.deepEqual(readCafeAppearanceOverrides(throwing), {});
  const s = memory();
  assert.equal(writeCafeAppearanceOverrides(s, { scout_1: { hairStyle: "bun", skinTone: "tone6" } }), true);
  assert.deepEqual(readCafeAppearanceOverrides(s), { scout_1: { hairStyle: "bun", skinTone: "tone6" } });
});

test("write: an empty table removes the key; missing and throwing storage give false and never throw", () => {
  const s = memory({ [CAFE_LOOK.storageKey]: "{}" });
  assert.equal(writeCafeAppearanceOverrides(s, {}), true);
  assert.ok(!(CAFE_LOOK.storageKey in s.data));
  assert.equal(writeCafeAppearanceOverrides(null, { manager: { build: "slim" } }), false);
  assert.equal(writeCafeAppearanceOverrides(throwing, { manager: { build: "slim" } }), false);
  assert.equal(writeCafeAppearanceOverrides(throwing, {}), false);
});

test("setCafeLookField adds without touching others; resetCafeLook removes only that role; neither mutates", () => {
  const start = { manager: { build: "slim" as const } };
  const next = setCafeLookField(start, "manager", "hairStyle", "bun");
  assert.deepEqual(next, { manager: { build: "slim", hairStyle: "bun" } });
  assert.deepEqual(start, { manager: { build: "slim" } });
  const two = setCafeLookField(next, "checker", "accessory", "glasses");
  const cleared = resetCafeLook(two, "manager");
  assert.deepEqual(cleared, { checker: { accessory: "glasses" } });
  assert.deepEqual(two.manager, { build: "slim", hairStyle: "bun" });
  assert.deepEqual(resetCafeLook({}, "manager"), {});
});

test("mergeCafeAppearance keeps unchanged fields and roles, and does not change the defaults", () => {
  const before = JSON.stringify(CAFE_APPEARANCE);
  const merged = mergeCafeAppearance(CAFE_APPEARANCE, { scout_2: { hairStyle: "cap" } });
  assert.equal(merged.scout_2.hairStyle, "cap");
  assert.equal(merged.scout_2.skinTone, CAFE_APPEARANCE.scout_2.skinTone);
  assert.equal(merged.scout_2.outfitColour, CAFE_APPEARANCE.scout_2.outfitColour);
  for (const role of CAFE_ROLES.filter((r) => r !== "scout_2")) assert.deepEqual(merged[role], CAFE_APPEARANCE[role]);
  assert.deepEqual(mergeCafeAppearance(CAFE_APPEARANCE, {}), CAFE_APPEARANCE);
  assert.equal(JSON.stringify(CAFE_APPEARANCE), before);
});
