import { Suspense } from "react";
import type { Metadata } from "next";
import { DEMO_TEXT } from "@/lib/contracts/demo";
import { demoColor } from "@/lib/theme";
import TraceDemo from "./TraceDemo";

export const metadata: Metadata = { title: "Open Kitchen demo trace" };

export default function DemoTracePage() {
  return (
    <main style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 16px 0" }} data-testid="demo-trace-page">
      <nav aria-label="Demo pages" style={{ marginBottom: 12, display: "flex", gap: 14, alignItems: "baseline" }}>
        <a href="/demo" style={{ textDecoration: "underline" }}>
          Back to the demo replay
        </a>
      </nav>
      <p
        role="note"
        style={{
          border: `1px solid ${demoColor.bannerEdge}`,
          borderLeft: `4px solid ${demoColor.bannerEdge}`,
          background: demoColor.bannerBg,
          color: demoColor.bannerInk,
          padding: "8px 16px",
          marginBottom: 16,
          borderRadius: 8,
        }}
      >
        {DEMO_TEXT.banner}
      </p>
      <Suspense fallback={null}>
        <TraceDemo />
      </Suspense>
    </main>
  );
}
