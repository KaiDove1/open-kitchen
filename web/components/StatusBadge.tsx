// A mission status as a coloured dot plus the word (never colour alone). Shared by the ops list and detail.
import type { MissionStatus } from "@/lib/contracts/ops";
import { missionStatusColor } from "@/lib/theme";

export default function StatusBadge({ status }: { status: MissionStatus }) {
  return (
    <span data-testid="status" style={{ whiteSpace: "nowrap", fontWeight: 700 }}>
      <span
        aria-hidden="true"
        style={{
          display: "inline-block",
          width: 10,
          height: 10,
          borderRadius: "50%",
          background: missionStatusColor[status],
          marginRight: 6,
        }}
      />
      {status.replace("_", " ")}
    </span>
  );
}
