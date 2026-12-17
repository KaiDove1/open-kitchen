// The public demo: one recorded mission, replayed with the same player as the ops replay. Made-up data only.
import { Suspense } from "react";
import type { CSSProperties } from "react";
import { DEMO_TEXT, DEMO_TEST_IDS } from "@/lib/contracts/demo";
import { demoColor, palette, radius, space } from "@/lib/theme";
import DemoView from "./DemoView";
import styles from "./demo.module.css";

const vars = {
  "--sp-sm": `${space.sm}px`,
  "--sp-md": `${space.md}px`,
  "--sp-lg": `${space.lg}px`,
  "--r-md": `${radius.md}px`,
  "--muted": palette.muted,
  "--banner-edge": demoColor.bannerEdge,
  "--banner-bg": demoColor.bannerBg,
  "--banner-ink": demoColor.bannerInk,
} as CSSProperties;

export default function DemoPage() {
  return (
    <main className={styles.page} style={vars} data-testid={DEMO_TEST_IDS.page}>
      <h1 className={styles.h1}>{DEMO_TEXT.heading}</h1>
      <p className={styles.intro}>{DEMO_TEXT.intro}</p>
      <p role="note" aria-label={DEMO_TEXT.bannerLabel} data-testid={DEMO_TEST_IDS.banner} className={styles.banner}>
        {DEMO_TEXT.banner}
      </p>
      <Suspense fallback={null}>
        <DemoView />
      </Suspense>
    </main>
  );
}
