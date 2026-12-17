// Pin visibility over replay time (step 11, D-040). Pure functions, no React, no fetching.
import type { PinState, ReplayPin, ReplayTimeline } from "../contracts/replay.ts";
import { visibleCount } from "./timeline.ts";

// One state per pin, in the same order as `pins`.
// - hidden: its atEventId is not shown yet.
// - shown: its atEventId is shown.
// - faded: shown, and its mergedAwayAtEventId is shown too.
// A pin whose atEventId is null (no events when it was found) or not in the timeline appears only at the end
// (every event shown). A mergedAwayAtEventId that is not in the timeline never fades the pin.
export function pinsAt(
  pins: readonly Pick<ReplayPin, "findingId" | "atEventId" | "mergedAwayAtEventId">[],
  timeline: Pick<ReplayTimeline, "eventIds" | "replayMs">,
  t: number,
): { findingId: string; state: PinState }[] {
  const shown = visibleCount(timeline, t);
  const total = timeline.eventIds.length;
  const index = new Map<string, number>();
  timeline.eventIds.forEach((id, i) => index.set(id, i));
  return pins.map((p) => {
    const at = p.atEventId === null ? undefined : index.get(p.atEventId);
    const visible = at === undefined ? shown >= total : at < shown;
    if (!visible) return { findingId: p.findingId, state: "hidden" as const };
    const gone = p.mergedAwayAtEventId === null ? undefined : index.get(p.mergedAwayAtEventId);
    return { findingId: p.findingId, state: gone !== undefined && gone < shown ? ("faded" as const) : ("shown" as const) };
  });
}
