import type { CafeRole } from "./cafe.ts";
import { CAFE_ROLES } from "./cafe.ts";

export const CAFE_LIGHTING_MODES = ["day", "night"] as const;
export type CafeLightingMode = (typeof CAFE_LIGHTING_MODES)[number];

export const CAFE_LIGHTING = {
  defaultMode: "day",
  storageKey: "open-kitchen:cafe-lighting",
  testAttr: "data-lighting",
} as const satisfies { defaultMode: CafeLightingMode; storageKey: string; testAttr: string };

export const CAFE_LIGHTING_TEXT = {
  button: "Night lighting",
  switchHover: "Light switch",
} as const;

export const CAFE_LIGHTING_TEST_IDS = {
  button: "cafe-light-switch",
} as const;

export type CafeLightingStorage = Pick<Storage, "getItem" | "setItem">;

export function isCafeLightingMode(value: unknown): value is CafeLightingMode {
  return value === "day" || value === "night";
}

export function toggleCafeLighting(mode: CafeLightingMode): CafeLightingMode {
  return mode === "day" ? "night" : "day";
}

export function readCafeLighting(storage: CafeLightingStorage | null | undefined): CafeLightingMode {
  try {
    const raw = storage?.getItem(CAFE_LIGHTING.storageKey);
    return isCafeLightingMode(raw) ? raw : CAFE_LIGHTING.defaultMode;
  } catch {
    return CAFE_LIGHTING.defaultMode;
  }
}

export function writeCafeLighting(storage: CafeLightingStorage | null | undefined, mode: CafeLightingMode): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CAFE_LIGHTING.storageKey, mode);
    return true;
  } catch {
    return false;
  }
}

export const CAFE_ART_MODES = ["line", "pixel"] as const;
export type CafeArtMode = (typeof CAFE_ART_MODES)[number];

export const CAFE_ART = {
  defaultMode: "line",
  storageKey: "open-kitchen:cafe-art",
  param: "art",
  testAttr: "data-art",
} as const satisfies { defaultMode: CafeArtMode; storageKey: string; param: string; testAttr: string };

export const CAFE_ART_TEXT = {
  button: "Pixel art",
} as const;

export const CAFE_ART_TEST_IDS = {
  button: "cafe-art-toggle",
} as const;

export function isCafeArtMode(value: unknown): value is CafeArtMode {
  return value === "line" || value === "pixel";
}

export function toggleCafeArtMode(mode: CafeArtMode): CafeArtMode {
  return mode === "line" ? "pixel" : "line";
}

export function parseCafeArtParam(value: string | null | undefined): CafeArtMode | null {
  return isCafeArtMode(value) ? value : null;
}

export function readCafeArtMode(
  storage: CafeLightingStorage | null | undefined,
  override: CafeArtMode | null = null,
): CafeArtMode {
  if (override) return override;
  try {
    const raw = storage?.getItem(CAFE_ART.storageKey);
    return isCafeArtMode(raw) ? raw : CAFE_ART.defaultMode;
  } catch {
    return CAFE_ART.defaultMode;
  }
}

export function writeCafeArtMode(storage: CafeLightingStorage | null | undefined, mode: CafeArtMode): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CAFE_ART.storageKey, mode);
    return true;
  } catch {
    return false;
  }
}

export const CAFE_SKIN_TONES = ["tone1", "tone2", "tone3", "tone4", "tone5", "tone6"] as const;
export type CafeSkinTone = (typeof CAFE_SKIN_TONES)[number];

export const CAFE_HAIR_STYLES = ["none", "short", "long", "bun", "spike", "beanie", "cap", "bob"] as const;
export type CafeHairStyle = (typeof CAFE_HAIR_STYLES)[number];

export const CAFE_HAIR_COLOURS = ["black", "darkBrown", "brown", "auburn", "blonde", "grey"] as const;
export type CafeHairColour = (typeof CAFE_HAIR_COLOURS)[number];

export const CAFE_OUTFIT_COLOURS = [
  "sage",
  "navy",
  "rust",
  "mustard",
  "plum",
  "teal",
  "cream",
  "charcoal",
  "berry",
  "sky",
] as const;
export type CafeOutfitColour = (typeof CAFE_OUTFIT_COLOURS)[number];

export const CAFE_ACCESSORIES = ["none", "glasses", "headset", "scarf", "apron", "tie", "badge"] as const;
export type CafeAccessory = (typeof CAFE_ACCESSORIES)[number];

export const CAFE_BUILDS = ["slim", "medium", "broad", "tall"] as const;
export type CafeBuild = (typeof CAFE_BUILDS)[number];

export type CafeAppearance = {
  skinTone: CafeSkinTone;
  hairStyle: CafeHairStyle;
  hairColour: CafeHairColour;
  outfitColour: CafeOutfitColour;
  accessory: CafeAccessory;
  build: CafeBuild;
};

export type CafeAppearanceTable = Readonly<Record<CafeRole, CafeAppearance>>;

export type CafeLookField = keyof CafeAppearance;

export const CAFE_LOOK_OPTIONS: { readonly [F in CafeLookField]: readonly CafeAppearance[F][] } = {
  outfitColour: CAFE_OUTFIT_COLOURS,
  hairStyle: CAFE_HAIR_STYLES,
  hairColour: CAFE_HAIR_COLOURS,
  accessory: CAFE_ACCESSORIES,
  skinTone: CAFE_SKIN_TONES,
  build: CAFE_BUILDS,
};

export const CAFE_LOOK_FIELDS: readonly CafeLookField[] = [
  "outfitColour",
  "hairStyle",
  "hairColour",
  "accessory",
  "skinTone",
  "build",
];

export const CAFE_LOOK_FIELD_LABELS: Record<CafeLookField, string> = {
  outfitColour: "Outfit colour",
  hairStyle: "Hair style",
  hairColour: "Hair colour",
  accessory: "Accessory",
  skinTone: "Skin tone",
  build: "Build",
};

export function cafeLookOptionLabel(value: string): string {
  const words = value.replace(/([A-Z])/g, " $1").replace(/(\d+)/g, " $1").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export type CafeAppearanceOverride = Partial<CafeAppearance>;
export type CafeAppearanceOverrides = Partial<Record<CafeRole, CafeAppearanceOverride>>;

export const CAFE_LOOK = {
  storageKey: "open-kitchen:cafe-looks",
} as const;

export const CAFE_LOOK_TEXT = {
  heading: (characterLabel: string) => `Look of ${characterLabel}`,
  note: "Saved in this browser only. Everyone else sees the default look.",
  reset: "Reset to default",
  close: "Close",
} as const;

export const CAFE_LOOK_TEST_IDS = {
  editor: "cafe-look-editor",
  reset: "cafe-look-reset",
  close: "cafe-look-close",
} as const;

export function cafeLookFieldTestId(field: CafeLookField): string {
  return `cafe-look-${field}`;
}

export type CafeLookEditorProps = {
  role: CafeRole;
  label: string;
  defaults: CafeAppearance;
  override: CafeAppearanceOverride | undefined;
  onChange: <F extends CafeLookField>(field: F, value: CafeAppearance[F]) => void;
  onReset: () => void;
  onClose: () => void;
};

export type CafeLookStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function isOption<F extends CafeLookField>(field: F, value: unknown): value is CafeAppearance[F] {
  return (CAFE_LOOK_OPTIONS[field] as readonly unknown[]).includes(value);
}

export function parseCafeAppearanceOverrides(raw: unknown): CafeAppearanceOverrides {
  const out: CafeAppearanceOverrides = {};
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return out;
  const byRole = raw as Record<string, unknown>;
  for (const role of CAFE_ROLES) {
    const entry = byRole[role];
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const fields = entry as Record<string, unknown>;
    const clean: CafeAppearanceOverride = {};
    for (const field of CAFE_LOOK_FIELDS) {
      const value = fields[field];
      if (isOption(field, value)) Object.assign(clean, { [field]: value });
    }
    if (Object.keys(clean).length > 0) out[role] = clean;
  }
  return out;
}

export function readCafeAppearanceOverrides(storage: CafeLookStorage | null | undefined): CafeAppearanceOverrides {
  try {
    const raw = storage?.getItem(CAFE_LOOK.storageKey);
    return raw ? parseCafeAppearanceOverrides(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function writeCafeAppearanceOverrides(
  storage: CafeLookStorage | null | undefined,
  overrides: CafeAppearanceOverrides,
): boolean {
  if (!storage) return false;
  try {
    if (Object.keys(overrides).length === 0) storage.removeItem(CAFE_LOOK.storageKey);
    else storage.setItem(CAFE_LOOK.storageKey, JSON.stringify(overrides));
    return true;
  } catch {
    return false;
  }
}

export function setCafeLookField<F extends CafeLookField>(
  overrides: CafeAppearanceOverrides,
  role: CafeRole,
  field: F,
  value: CafeAppearance[F],
): CafeAppearanceOverrides {
  return { ...overrides, [role]: { ...overrides[role], [field]: value } };
}

export function resetCafeLook(overrides: CafeAppearanceOverrides, role: CafeRole): CafeAppearanceOverrides {
  const next = { ...overrides };
  delete next[role];
  return next;
}

export function mergeCafeAppearance(
  defaults: CafeAppearanceTable,
  overrides: CafeAppearanceOverrides,
): CafeAppearanceTable {
  const out = { ...defaults } as Record<CafeRole, CafeAppearance>;
  for (const role of Object.keys(defaults) as CafeRole[]) {
    const own = overrides[role];
    if (own) out[role] = { ...defaults[role], ...own };
  }
  return out;
}

export const CAFE_CHARACTER_STYLE_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type CafeCharacterStyleNumber = (typeof CAFE_CHARACTER_STYLE_NUMBERS)[number];

export const CAFE_CHARACTER_STYLE_PICK: CafeCharacterStyleNumber | null = null;

export type CafeCharacterLook = {
  role: CafeRole;
  style: CafeCharacterStyleNumber | null;
  appearance: CafeAppearance;
};

export type CafeFigureProps = {
  look: CafeCharacterLook;
};
