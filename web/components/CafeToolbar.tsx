"use client";
import {
  CAFE_ART_TEST_IDS,
  CAFE_ART_TEXT,
  CAFE_LIGHTING_TEST_IDS,
  CAFE_LIGHTING_TEXT,
  CAFE_LINE_TINT_TEST_IDS,
  CAFE_LINE_TINT_TEXT,
  type CafeArtMode,
  type CafeLightingMode,
  type CafeLineTint,
} from "@/lib/contracts/cafeLook";
import { cafeUiVars } from "./cafeUiVars";
import styles from "./CafeToolbar.module.css";

export type CafeToolbarProps = {
  title?: string;
  art: CafeArtMode;
  onToggleArt: () => void;
  tint: CafeLineTint;
  onToggleTint: () => void;
  lighting: CafeLightingMode;
  onToggleLighting: () => void;
};

type SegmentedProps = {
  testId: string;
  name: string;
  options: readonly [string, string];
  secondOn: boolean;
  onToggle: () => void;
};

function Segmented({ testId, name, options, secondOn, onToggle }: SegmentedProps) {
  return (
    <button type="button" className={styles.segmented} aria-pressed={secondOn} aria-label={name} data-testid={testId} onClick={onToggle}>
      <span className={styles.segment} data-on={!secondOn} aria-hidden="true">
        {options[0]}
      </span>
      <span className={styles.segment} data-on={secondOn} aria-hidden="true">
        {options[1]}
      </span>
    </button>
  );
}

export default function CafeToolbar({ title = "The cafe", art, onToggleArt, tint, onToggleTint, lighting, onToggleLighting }: CafeToolbarProps) {
  return (
    <div className={styles.bar} style={cafeUiVars} role="toolbar" aria-label="Cafe view controls" data-testid="cafe-toolbar">
      <span className={styles.title}>{title}</span>
      <div className={styles.controls}>
        <Segmented testId={CAFE_ART_TEST_IDS.button} name={CAFE_ART_TEXT.button} options={["Line", "Pixel"]} secondOn={art === "pixel"} onToggle={onToggleArt} />
        {art === "line" && (
          <Segmented testId={CAFE_LINE_TINT_TEST_IDS.button} name={CAFE_LINE_TINT_TEXT.button} options={["Grey", "Colour"]} secondOn={tint === "colour"} onToggle={onToggleTint} />
        )}
        <Segmented testId={CAFE_LIGHTING_TEST_IDS.button} name={CAFE_LIGHTING_TEXT.button} options={["Day", "Night"]} secondOn={lighting === "night"} onToggle={onToggleLighting} />
      </div>
    </div>
  );
}
