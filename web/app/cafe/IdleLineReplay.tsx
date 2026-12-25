"use client";

import { useCallback } from "react";
import type { CafeCharacterFrame } from "@/lib/contracts/cafe";
import type { CafeCharacterMenuRequest } from "@/lib/contracts/cafeMenu";
import type { CafeLightingMode, CafeLineTint } from "@/lib/contracts/cafeLook";
import LineReplay from "./line/LineReplay";
import { MissionBoardAlt } from "./MissionBoardAlt";
import { useIdleDay } from "./useIdleDay";

const NO_SELECT = () => {};

export default function IdleLineReplay({ showStats, lighting, onToggleLighting, onCharacterMenu, tint }: {
  showStats: boolean;
  lighting: CafeLightingMode;
  onToggleLighting: () => void;
  onCharacterMenu: (request: CafeCharacterMenuRequest, character: CafeCharacterFrame | undefined) => void;
  tint: CafeLineTint;
}) {
  const { frame, tRef } = useIdleDay();
  const openMenu = useCallback(
    (request: CafeCharacterMenuRequest) => onCharacterMenu(request, frame.characters.find((c) => c.role === request.role)),
    [onCharacterMenu, frame],
  );
  return (
    <>
      <LineReplay
        frame={frame}
        tRef={tRef}
        speed={1}
        selected={null}
        onSelect={NO_SELECT}
        showStats={showStats}
        lighting={lighting}
        onToggleLighting={onToggleLighting}
        onCharacterMenu={openMenu}
        art="line"
        tint={tint}
      />
      <MissionBoardAlt board={frame.board} />
    </>
  );
}
