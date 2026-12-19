import { BUILDING_SIGNS, CAFE_TEXT, type CafeCharacterFrame } from "@/lib/contracts/cafe";
import { STATE_LABEL, type CharacterState } from "@/lib/cafe/characterState";
import { cafeRoleColor, cafeUi } from "@/lib/theme";

export type CafeStatusPill = { text: string; color: string };

export function cafeStatusPill(c: Pick<CafeCharacterFrame, "state" | "errored" | "seen" | "destination">): CafeStatusPill {
  if (c.errored) return { text: "Stopped with an error", color: cafeUi.status.error };
  if (!c.seen) return { text: "Not in this mission yet", color: cafeUi.status.idle };
  const state: CharacterState = c.state;
  let text = STATE_LABEL[state];
  if (state === "away") text = c.destination ? `Away at ${BUILDING_SIGNS[c.destination]}` : `Away${CAFE_TEXT.outsideSuffix}`;
  return { text, color: cafeUi.status[state] };
}

export function cafeRoleDot(role: keyof typeof cafeRoleColor): string {
  return cafeRoleColor[role];
}

const DOT_MIN_CONTRAST = 3;
const DOT_SURFACE = "#141416";
const DOT_RING = "#d8d8e0";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function cafeRoleDotStyle(role: keyof typeof cafeRoleColor): { background: string; outline?: string } {
  const background = cafeRoleColor[role];
  const contrast = (luminance(background) + 0.05) / (luminance(DOT_SURFACE) + 0.05);
  return contrast < DOT_MIN_CONTRAST ? { background, outline: `1px solid ${DOT_RING}` } : { background };
}

export function cafeDotStyle(color: string): { background: string; outline?: string } {
  const contrast = (luminance(color) + 0.05) / (luminance(DOT_SURFACE) + 0.05);
  return contrast < DOT_MIN_CONTRAST ? { background: color, outline: `1px solid ${DOT_RING}` } : { background: color };
}
