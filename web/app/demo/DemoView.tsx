"use client";
// The public demo player: the recorded demo bundle, built into the page. No fetch, no /api, no link to /ops.
import { useSearchParams } from "next/navigation";
import { DEMO_BUNDLE } from "@/lib/demo/demoBundle";
import { demoStatusNote } from "@/lib/contracts/demo";
import { REPLAY_VIEW_PARAM, parseReplayView } from "@/lib/contracts/replay";
import ReplayPlayer from "@/components/ReplayPlayer";

export default function DemoView() {
  const searchParams = useSearchParams();
  return (
    <ReplayPlayer
      bundle={DEMO_BUNDLE}
      initialView={parseReplayView(searchParams.get(REPLAY_VIEW_PARAM))}
      showStats={searchParams.has("stats")}
      showCost={false}
      statusNote={demoStatusNote(DEMO_BUNDLE.mission.status)}
    />
  );
}
