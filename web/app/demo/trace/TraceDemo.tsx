"use client";
import { useSearchParams } from "next/navigation";
import { DEMO_BUNDLE } from "@/lib/demo/demoBundle";
import TraceView, { TRACE_TABS } from "@/components/trace/TraceView";
import type { TraceTabId } from "@/components/trace/TraceView";

export default function TraceDemo() {
  const params = useSearchParams();
  const tab = TRACE_TABS.find((x) => x.id === params.get("tab"))?.id as TraceTabId | undefined;
  const at = Number(params.get("event"));
  return (
    <TraceView
      bundle={DEMO_BUNDLE}
      initialTab={tab}
      initialMode={params.get("graph") === "expanded" ? "expanded" : "aggregated"}
      initialEvent={Number.isInteger(at) && at > 0 ? at : null}
    />
  );
}
