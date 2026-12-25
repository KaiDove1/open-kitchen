import type { Metadata } from "next";
import Link from "next/link";
import styles from "./home.module.css";

const ROLE_DOTS = ["#2f4858", "#7a9e7e", "#bc6c25", "#5fa8d3", "#f2e3c6", "#2a9d8f", "#6d3b5e", "#e9c46a", "#3d405b", "#c1416b"];

export const metadata: Metadata = { title: "Home · Open Kitchen" };

export default function Home() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.dots} aria-hidden="true">
          {ROLE_DOTS.map((color) => (
            <span key={color} style={{ background: color }} />
          ))}
        </div>
        <p className={styles.eyebrow}>A virtual cafe whose AI agents do real work</p>
        <h1 className={styles.title}>Open Kitchen</h1>
        <p className={styles.lead}>
          Ten agents scout events, price a menu, forecast demand and draft an application. Every step lands in one
          append-only log, and a person approves anything that leaves the building.
        </p>
        <div className={styles.links}>
          <Link href="/demo" className={styles.primary}>
            Watch the demo replay
          </Link>
          <Link href="/cafe" className={styles.ghost}>
            Open the cafe view
          </Link>
          <Link href="/demo/trace" className={styles.ghost}>
            Trace the demo mission
          </Link>
          <Link href="/how-it-works" className={styles.ghost}>
            How it works
          </Link>
        </div>
      </section>
    </main>
  );
}
