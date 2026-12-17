"use client";
import { CAFE_LIGHTING_TEST_IDS, CAFE_LIGHTING_TEXT, type CafeLightingMode } from "@/lib/contracts/cafeLook";
import styles from "./ReplayPlayer.module.css";

type Props = { mode: CafeLightingMode; onToggle: () => void };

export default function LightSwitchButton({ mode, onToggle }: Props) {
  return (
    <button
      type="button"
      className={styles.toggleButton}
      aria-pressed={mode === "night"}
      data-testid={CAFE_LIGHTING_TEST_IDS.button}
      onClick={onToggle}
    >
      {CAFE_LIGHTING_TEXT.button}
    </button>
  );
}
