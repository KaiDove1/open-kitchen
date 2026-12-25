// The public demo: one recorded mission, replayed with the same player as the ops replay. Made-up data only.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { CSSProperties } from "react";
import { DEMO_TEXT, DEMO_TEST_IDS, demoCostText } from "@/lib/contracts/demo";
import { DEMO_BUNDLE } from "@/lib/demo/demoBundle";
import { demoColor, radius, space } from "@/lib/theme";
import DemoView from "./DemoView";
import styles from "./demo.module.css";

const vars = {
  "--sp-sm": `${space.sm}px`,
  "--sp-md": `${space.md}px`,
  "--sp-lg": `${space.lg}px`,
  "--r-md": `${radius.md}px`,
  "--muted": "var(--d-text-2)",
  "--banner-edge": demoColor.bannerEdge,
  "--banner-bg": demoColor.bannerBg,
  "--banner-ink": demoColor.bannerInk,
} as CSSProperties;

export const metadata: Metadata = { title: "Demo replay · Open Kitchen" };

export default function DemoPage() {
  return (
    <main className={styles.page} style={vars} data-testid={DEMO_TEST_IDS.page}>
      <h1 className={styles.h1}>{DEMO_TEXT.heading}</h1>
      <p className={styles.intro}>{DEMO_TEXT.intro}</p>
      <p role="note" aria-label={DEMO_TEXT.bannerLabel} data-testid={DEMO_TEST_IDS.banner} className={styles.banner}>
        {DEMO_TEXT.banner}
      </p>
      <p className={styles.intro} data-testid={DEMO_TEST_IDS.cost}>
        {demoCostText(DEMO_BUNDLE.mission.costUsd)}
      </p>
      <p className={styles.intro}>
        <Link href="/demo/trace" style={{ textDecoration: "underline", display: "inline-block", padding: "4px 0" }}>See the same mission as a trace</Link>
      </p>
      <Suspense fallback={null}>
        <DemoView />
      </Suspense>
    </main>
  );
}
