import type { CSSProperties } from "react";
import { cafeUi } from "@/lib/theme";

export const cafeUiVars = {
  "--ui-bar": cafeUi.bar,
  "--ui-surface": cafeUi.surface,
  "--ui-raised": cafeUi.surfaceRaised,
  "--ui-border": cafeUi.border,
  "--ui-text": cafeUi.text,
  "--ui-muted": cafeUi.textMuted,
  "--ui-hover": cafeUi.hover,
  "--ui-focus": cafeUi.focus,
  "--ui-seg-on": cafeUi.segmentOn,
  "--ui-seg-on-text": cafeUi.segmentOnText,
  "--ui-error": cafeUi.status.error,
} as CSSProperties;

export const cafeStatusColor = cafeUi.status;
