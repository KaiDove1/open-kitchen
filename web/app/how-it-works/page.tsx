import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import FlowDiagram from "./FlowDiagram";
import { DEMO_PATH, GITHUB_URL, MEASURED, NOT_CLAIMED, ROSTER, STACK, TRUST } from "./content";
import styles from "./how.module.css";

export const metadata: Metadata = {
  title: "How Open Kitchen works",
  description: "A virtual cafe whose AI agents do real work for a small matcha business.",
};

export default function HowItWorksPage() {
  return (
    <main className={styles.page} data-testid="how-page">
      <section className={styles.hero} data-testid="how-hero">
        <p className={styles.kicker}>Open Kitchen</p>
        <h1 className={styles.title}>A virtual cafe where AI agents do real work.</h1>
        <p className={styles.lede}>
          A manager splits a mission into tasks for scouts, an analyst, a pricer, a forecaster and a drafter. An
          independent checker can only fail the result, and the owner approves what is sent. It is built for a small
          matcha business.
        </p>
        <div className={styles.actions}>
          <Link href={DEMO_PATH} className={styles.primary} data-testid="how-watch">
            Watch the cafe
          </Link>
          <a href={GITHUB_URL} className={styles.secondary} data-testid="how-github-hero">
            Read the code
          </a>
        </div>
        <p className={styles.fine}>The demo replays one recorded mission with made-up data. It costs $0 and calls no model.</p>
      </section>

      <section className={`${styles.section} ${styles.reveal}`} aria-labelledby="roster-h" data-testid="how-roster">
        <h2 id="roster-h" className={styles.h2}>Every robot is an agent.</h2>
        <ul className={styles.roster}>
          {ROSTER.map((agent) => (
            <li key={agent.name} className={styles.card} style={{ "--role": agent.colour } as CSSProperties}>
              <span className={styles.swatch} aria-hidden="true" />
              <h3 className={styles.h3}>{agent.name}</h3>
              <p className={styles.body}>{agent.line}</p>
              <span className={styles.tag}>{agent.code ? "plain code" : "uses a model"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${styles.section} ${styles.reveal}`} aria-labelledby="flow-h" data-testid="how-flow-section">
        <h2 id="flow-h" className={styles.h2}>How a mission flows.</h2>
        <p className={styles.lead}>
          Scouts work in parallel, duplicates are merged in code, and each step hands its result to the next. Every
          step is one row in the event log.
        </p>
        <FlowDiagram />
      </section>

      <section className={`${styles.section} ${styles.reveal}`} aria-labelledby="trust-h" data-testid="how-trust">
        <h2 id="trust-h" className={styles.h2}>Built for trust.</h2>
        <ol className={styles.trust}>
          {TRUST.map((item) => (
            <li key={item.title} className={styles.trustItem}>
              <h3 className={styles.h3}>{item.title}</h3>
              <p className={styles.body}>{item.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${styles.section} ${styles.reveal}`} aria-labelledby="measured-h" data-testid="how-measured">
        <h2 id="measured-h" className={styles.h2}>Measured.</h2>
        <p className={styles.lead}>Only figures that were measured and written down in the repo, with their caveats.</p>
        <ul className={styles.measured}>
          {MEASURED.map((row) => (
            <li key={row.what} className={styles.stat}>
              <p className={styles.figure}>{row.figure}</p>
              <p className={styles.statWhat}>{row.what}</p>
              <p className={styles.caveat}>{row.caveat}</p>
            </li>
          ))}
        </ul>
        <p className={styles.fine}>{NOT_CLAIMED}</p>
      </section>

      <section className={`${styles.section} ${styles.reveal}`} aria-labelledby="stack-h" data-testid="how-stack">
        <h2 id="stack-h" className={styles.h2}>The stack.</h2>
        <ul className={styles.chips}>
          {STACK.map((item) => (
            <li key={item} className={styles.chip}>{item}</li>
          ))}
        </ul>
      </section>

      <section className={`${styles.section} ${styles.closing} ${styles.reveal}`}>
        <h2 className={styles.h2}>See it work.</h2>
        <div className={styles.actions}>
          <Link href={DEMO_PATH} className={styles.primary}>Watch the cafe</Link>
          <a href={GITHUB_URL} className={styles.secondary} data-testid="how-github">
            GitHub: KaiDove1/open-kitchen
          </a>
        </div>
      </section>
    </main>
  );
}
