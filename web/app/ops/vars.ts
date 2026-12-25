// CSS variables for the ops pages, taken from lib/theme.ts so the ops view matches the rest of the site.
import type { CSSProperties } from "react";
import { palette, radius, space } from "@/lib/theme";

export const opsVars = {
  "--sp-xs": `${space.xs}px`,
  "--sp-sm": `${space.sm}px`,
  "--sp-md": `${space.md}px`,
  "--sp-lg": `${space.lg}px`,
  "--r-sm": `${radius.sm}px`,
  "--r-md": `${radius.md}px`,
  "--line": palette.line,
  "--muted": "var(--d-text-2)",
  "--accent": "var(--d-accent)",
  "--on-accent": "var(--d-on-accent)",
} as CSSProperties;
