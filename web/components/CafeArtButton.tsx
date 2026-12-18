"use client";
import { CAFE_ART_TEST_IDS, CAFE_ART_TEXT, type CafeArtMode } from "@/lib/contracts/cafeLook";
import styles from "./ReplayPlayer.module.css";

type Props = { mode: CafeArtMode; onToggle: () => void };

export default function CafeArtButton({ mode, onToggle }: Props) {
  return (
    <button
      type="button"
      className={styles.toggleButton}
      aria-pressed={mode === "pixel"}
      data-testid={CAFE_ART_TEST_IDS.button}
      onClick={onToggle}
    >
      {CAFE_ART_TEXT.button}
    </button>
  );
}
