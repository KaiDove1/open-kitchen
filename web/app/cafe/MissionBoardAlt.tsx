import type { CSSProperties } from "react";
import {
  CAFE_TEST_IDS,
  MISSION_STEP_IDS,
  missionBoardSummary,
  missionStepLine,
  type MissionBoardState,
} from "@/lib/contracts/cafe";

export function MissionBoardAlt({ board }: { board?: MissionBoardState }) {
  if (!board) return null;
  return (
    <div data-testid={CAFE_TEST_IDS.missionBoard} style={visuallyHidden}>
      <p>{missionBoardSummary(board)}</p>
      <ul>
        {MISSION_STEP_IDS.map((id) => (
          <li key={id}>{missionStepLine(id, board.steps[id])}</li>
        ))}
      </ul>
    </div>
  );
}

const visuallyHidden: CSSProperties = {
  position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden",
  clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0,
};
