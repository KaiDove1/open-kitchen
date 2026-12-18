"use client";

import type { CafeLightingMode } from "@/lib/contracts/cafeLook";
import LineReplay from "./line/LineReplay";
import { useIdleDay } from "./useIdleDay";

const NO_SELECT = () => {};

export default function IdleLineReplay({ showStats, lighting, onToggleLighting }: {
  showStats: boolean;
  lighting: CafeLightingMode;
  onToggleLighting: () => void;
}) {
  const { frame, tRef } = useIdleDay();
  return (
    <LineReplay
      frame={frame}
      tRef={tRef}
      speed={1}
      selected={null}
      onSelect={NO_SELECT}
      showStats={showStats}
      lighting={lighting}
      onToggleLighting={onToggleLighting}
      art="line"
    />
  );
}
