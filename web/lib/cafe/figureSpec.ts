import type { CafeAppearance, CafeBuild, CafeCharacterStyleNumber } from "../contracts/cafeLook.ts";
import { cafeCharacterColor } from "../theme.ts";
import { STYLES, type Accessory, type PersonSpec } from "./characterStyles.ts";

const TODAY: PersonSpec = {
  skin: "",
  top: "",
  bottom: "#2f2a3a",
  shoe: "#2b2230",
  headW: 0.28,
  headShape: "s",
  bodyW: 0.3,
  bodyH: 0.5,
  bodyD: 0.2,
  bodyShape: "b",
  legH: 0.45,
  legW: 0.1,
};

const BUILD_WIDTH: Record<CafeBuild, number> = { slim: 0.85, medium: 1, broad: 1.2, tall: 0.95 };
const BUILD_HEIGHT: Record<CafeBuild, number> = { slim: 1, medium: 1, broad: 0.97, tall: 1.12 };

function accessoryFor(appearance: CafeAppearance): Accessory[] {
  const colour = appearance.accessory === "none" ? null : cafeCharacterColor.accessory[appearance.accessory];
  if (colour === null || appearance.accessory === "none") return [];
  return [{ k: appearance.accessory, c: colour }];
}

function baseFor(style: CafeCharacterStyleNumber | null): PersonSpec {
  if (style === null) return TODAY;
  return { ...STYLES[style - 1].people[0] };
}

export function figureSpec(appearance: CafeAppearance, style: CafeCharacterStyleNumber | null): PersonSpec {
  const base = baseFor(style);
  const width = BUILD_WIDTH[appearance.build];
  const height = BUILD_HEIGHT[appearance.build];
  return {
    ...base,
    skin: cafeCharacterColor.skin[appearance.skinTone],
    top: cafeCharacterColor.outfit[appearance.outfitColour],
    bodyW: base.bodyW * width,
    legW: base.legW * (appearance.build === "broad" ? 1.15 : appearance.build === "slim" ? 0.9 : 1),
    bodyH: base.bodyH * height,
    legH: base.legH * height,
    hair: { kind: appearance.hairStyle, c: cafeCharacterColor.hair[appearance.hairColour] },
    acc: accessoryFor(appearance),
  };
}

export function figureKey(appearance: CafeAppearance, style: CafeCharacterStyleNumber | null): string {
  return [
    style ?? "today",
    appearance.skinTone,
    appearance.hairStyle,
    appearance.hairColour,
    appearance.outfitColour,
    appearance.accessory,
    appearance.build,
  ].join("|");
}
