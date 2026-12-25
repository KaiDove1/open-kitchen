"use client";
import Link from "next/link";
import { useMemo } from "react";
import { OPS_LIMITS } from "@/lib/contracts/ops";
import { countOf } from "@/lib/contracts/scoreboard";
import AgentRoster from "@/components/dashboard/AgentRoster";
import AgentTable from "@/components/dashboard/AgentTable";
import ApprovalsInbox from "@/components/dashboard/ApprovalsInbox";
import type { InboxItem } from "@/components/dashboard/ApprovalsInbox";
import CafeLinkCard from "@/components/dashboard/CafeLinkCard";
import CostChart from "@/components/dashboard/CostChart";
import KpiCard from "@/components/dashboard/KpiCard";
import LiveFeed from "@/components/dashboard/LiveFeed";
import { ROLE_ORDER, finishedMissions, formatClock, formatUsd, median, roleActivity, taskDurations } from "@/components/dashboard/metrics";
import { useDashboard } from "@/components/dashboard/useDashboard";
import { useTheme } from "@/components/dashboard/useTheme";
import StatusBadge from "@/components/StatusBadge";
import NewMissionForm from "./NewMissionForm";
import { opsVars } from "./vars";
import styles from "@/components/dashboard/dashboard.module.css";

const THEME_WORD = { system: "Theme: system", light: "Theme: light", dark: "Theme: dark" } as const;

export default function OpsList() {
  const { missions, scoreboard, details, focusId, failed, updatedAt, reload } = useDashboard();
  const [theme, cycleTheme] = useTheme();

  const list = useMemo(() => missions?.missions ?? [], [missions]);
  const focus = focusId ? (details[focusId] ?? null) : null;
  const activity = useMemo(() => roleActivity(focus), [focus]);
  const working = ROLE_ORDER.filter((r) => activity[r].state === "working").length;
  const finished = useMemo(() => finishedMissions(list), [list]);
  const finishedReal = finished.filter((m) => !m.isDemo);
  const realCount = list.filter((m) => !m.isDemo).length;
  const medianCost = median(finishedReal.map((m) => m.costUsd));
  const durations = useMemo(() => taskDurations(Object.values(details).filter((d) => !d.mission.isDemo)), [details]);

  const inbox: InboxItem[] = list
    .filter((m) => m.status === "waiting_approval")
    .flatMap((m) => {
      const d = details[m.id];
      return d?.approval && d.approval.status === "pending"
        ? [{ mission: m, approval: d.approval, draft: d.draft ?? null, check: d.check ?? null }]
        : [];
    });

  const checker = scoreboard?.checker.passed;
  const loaded = missions !== null;

  return (
    <main className={styles.page} style={opsVars}>
      <div className={styles.shell}>
        <header className={`${styles.header} ${styles.rise}`}>
          <div>
            <p className={styles.eyebrow}>Open Kitchen · Ops</p>
            <h1 className={styles.title}>Mission control</h1>
            <p className={styles.subtitle}>Dev only. Real missions from the events log, so never public.</p>
          </div>
          <nav className={styles.tools} aria-label="Ops pages">
            {missions && (
              <span className={styles.pill} data-testid="budget" aria-live="polite">
                ${missions.budget.remainingUsd.toFixed(2)} of ${missions.budget.limitUsd} left since {missions.budget.since}
              </span>
            )}
            <span className={`${styles.pill} ${styles.pillMuted}`}>
              <span className={`${styles.live} ${failed ? styles.liveOff : ""}`} aria-hidden="true" />
              {failed ? "Offline" : updatedAt ? `Updated ${formatClock(new Date(updatedAt).toISOString())}` : "Connecting"}
            </span>
            <Link className={styles.pill} href="/ops/scoreboard">
              Scoreboard
            </Link>
            <Link className={styles.pill} href="/cafe">
              Cafe view
            </Link>
            <button type="button" className={`${styles.pill} ${styles.pillButton}`} onClick={cycleTheme}>
              {THEME_WORD[theme]}
            </button>
          </nav>
        </header>

        {failed && (
          <p role="alert" className={styles.alert}>
            Could not reach /api/ops/missions. Showing the last good data{loaded ? "" : " (none yet)"}.
          </p>
        )}

        <section className={styles.kpis} aria-label="Key numbers">
          {loaded ? (
            <>
              <KpiCard
                index={0}
                testId="kpi-missions"
                label="Missions run"
                value={list.length}
                hint={`${realCount} real, ${list.length - realCount} demo${list.length >= OPS_LIMITS.listLimit ? ` (latest ${OPS_LIMITS.listLimit})` : ""}`}
              />
              <KpiCard
                index={1}
                testId="kpi-median-cost"
                label="Median cost per mission"
                value={medianCost === null ? "n/a" : formatUsd(medianCost)}
                hint={finishedReal.length === 0 ? "No finished real missions yet" : `${finishedReal.length} finished real missions`}
                spark={finishedReal.map((m) => m.costUsd)}
              />
              <KpiCard
                index={2}
                testId="kpi-checker"
                label="Checker passed"
                value={checker ? countOf(checker) : "n/a"}
                hint="Draft checks, real missions"
                tone={checker && checker.total > 0 && checker.count === checker.total ? "good" : "neutral"}
                ratio={checker && checker.total > 0 ? checker.count / checker.total : null}
              />
              <KpiCard
                index={3}
                testId="kpi-approvals"
                label="Approvals waiting"
                value={inbox.length}
                hint={inbox.length > 0 ? "Open the inbox below" : "Inbox is clear"}
                tone={inbox.length > 0 ? "warn" : "neutral"}
                href="#approvals"
              />
              <KpiCard
                index={4}
                testId="kpi-working"
                label="Agents working now"
                value={`${working} of ${ROLE_ORDER.length}`}
                hint={focus ? focus.mission.title : "No mission yet"}
                tone={working > 0 ? "good" : "neutral"}
              />
            </>
          ) : (
            Array.from({ length: 5 }, (_, i) => <div key={i} className={styles.skeleton} />)
          )}
        </section>

        <div className={styles.grid}>
          <section className={`${styles.card} ${styles.span8} ${styles.rise}`} style={{ "--i": 5 } as React.CSSProperties} aria-label="Cost per mission">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Cost per mission</h2>
              <span className={styles.panelMeta}>{finished.length > 0 ? `Last ${finished.length} finished, oldest first` : "No finished missions yet"}</span>
            </div>
            {finished.length > 0 ? <CostChart missions={finished} /> : <p className={styles.empty}>Nothing to chart until a mission finishes.</p>}
          </section>

          <section className={`${styles.card} ${styles.span4} ${styles.stretch} ${styles.rise}`} style={{ "--i": 6 } as React.CSSProperties} aria-label="Cafe view">
            <CafeLinkCard replayMissionId={focusId} />
          </section>

          <section id="approvals" className={`${styles.card} ${styles.span5} ${styles.rise}`} style={{ "--i": 7 } as React.CSSProperties} aria-label="Approvals inbox">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>
                Approvals inbox
                {inbox.length > 0 && <span className={styles.badgeCount}>{inbox.length}</span>}
              </h2>
              <span className={styles.panelMeta}>Approving sends nothing</span>
            </div>
            <ApprovalsInbox items={inbox} onDecided={reload} />
          </section>

          <section className={`${styles.card} ${styles.span7} ${styles.rise}`} style={{ "--i": 8 } as React.CSSProperties} aria-label="Agent roster">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Agent roster</h2>
              <span className={styles.panelMeta}>{focus ? `Latest mission: ${focus.mission.title}` : "No mission yet"}</span>
            </div>
            <AgentRoster activity={activity} />
          </section>

          <section className={`${styles.card} ${styles.span6} ${styles.rise}`} style={{ "--i": 9 } as React.CSSProperties} aria-label="Live event feed">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Live event feed</h2>
              <span className={styles.panelMeta}>
                {focus ? (
                  <>
                    {focus.mission.title} · <Link href={`/ops/${focus.mission.id}`}>open mission</Link>
                  </>
                ) : (
                  "Waiting for a mission"
                )}
              </span>
            </div>
            <LiveFeed key={focus?.mission.id ?? "none"} events={focus?.events ?? []} />
          </section>

          <section className={`${styles.card} ${styles.span6} ${styles.rise}`} style={{ "--i": 10 } as React.CSSProperties} aria-label="Per-agent latency and cost">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Per-agent time and cost</h2>
              <span className={styles.panelMeta}>Real missions; time from event stamps</span>
            </div>
            {scoreboard && scoreboard.missions.done.total > 0 ? (
              <AgentTable scoreboard={scoreboard} durations={durations} />
            ) : (
              <p className={styles.empty}>No real missions yet, so there is nothing to total.</p>
            )}
          </section>

          <section className={`${styles.card} ${styles.span12} ${styles.rise}`} style={{ "--i": 11 } as React.CSSProperties} aria-label="Missions">
            <details className={styles.formCard} open>
              <summary>Start a mission</summary>
              <NewMissionForm busy={missions?.busy ?? false} />
            </details>
          </section>

          <section className={`${styles.card} ${styles.span12} ${styles.rise}`} style={{ "--i": 12 } as React.CSSProperties} aria-label="All missions">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>Missions</h2>
              <span className={styles.panelMeta}>Newest first, up to {OPS_LIMITS.listLimit}</span>
            </div>
            {!loaded && !failed && <p className={styles.empty}>Loading.</p>}
            {loaded && list.length === 0 && <p className={styles.empty}>No missions yet.</p>}
            {list.length > 0 && (
              <div className={styles.tableScroll}>
                <table className={styles.dataTable} data-testid="mission-table">
                  <caption className={styles.sr}>Missions, newest first (up to {OPS_LIMITS.listLimit})</caption>
                  <thead>
                    <tr>
                      <th scope="col">Mission</th>
                      <th scope="col">Status</th>
                      <th scope="col">Created</th>
                      <th scope="col" className={styles.numCol}>Cost</th>
                      <th scope="col" className={styles.numCol}>Leads</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((m) => (
                      <tr key={m.id} data-testid="mission-row">
                        <th scope="row">
                          <Link className={styles.link} href={`/ops/${m.id}`}>
                            {m.title}
                          </Link>
                          {m.isDemo && <span className={styles.demoTag}>demo</span>}
                        </th>
                        <td>
                          <StatusBadge status={m.status} />
                        </td>
                        <td>{new Date(m.createdAt).toLocaleString()}</td>
                        <td className={styles.numCol}>${m.costUsd.toFixed(4)}</td>
                        <td className={styles.numCol}>{m.leadCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
