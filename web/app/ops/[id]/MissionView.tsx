"use client";
// One mission: header, live event feed (polled with ?after=<last id>) and the leads table.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type {
  AgentTaskView,
  ApprovalView,
  CheckView,
  DraftView,
  EventScoreView,
  ForecastView,
  Finding,
  MenuItemView,
  MergeView,
  Mission,
  MissionDetailResponse,
  OpsEvent,
  PricePlanView,
  ScoutView,
} from "@/lib/contracts/ops";
import { CHECK_NOT_SAVED, DRAFT_NOT_SAVED, FINISHED_STATUSES, FORECAST_NOT_SAVED, OPS_LIMITS, OPS_SECTION_IDS, opsAgentLabel } from "@/lib/contracts/ops";
import { replayPagePath } from "@/lib/contracts/replay";
import AgentTaskStrip from "@/components/AgentTaskStrip";
import MenuItemsList from "@/components/MenuItemsList";
import PricePlanTable from "@/components/PricePlanTable";
import ApprovalPanel from "@/components/ApprovalPanel";
import CheckPanel from "@/components/CheckPanel";
import DraftPanel from "@/components/DraftPanel";
import ForecastPanel from "@/components/ForecastPanel";
import FindingsTable from "@/components/FindingsTable";
import ScoutStrip from "@/components/ScoutStrip";
import StatusBadge from "@/components/StatusBadge";
import { opsVars } from "../vars";
import styles from "../ops.module.css";

export default function MissionView() {
  const { id } = useParams<{ id: string }>();
  const [mission, setMission] = useState<Mission | null>(null);
  const [events, setEvents] = useState<OpsEvent[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [scores, setScores] = useState<EventScoreView[]>([]);
  const [scouts, setScouts] = useState<ScoutView[]>([]);
  const [agentTasks, setAgentTasks] = useState<AgentTaskView[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemView[]>([]);
  const [pricePlan, setPricePlan] = useState<PricePlanView | null>(null);
  const [forecast, setForecast] = useState<ForecastView | null>(null);
  const [draft, setDraft] = useState<DraftView | null>(null);
  const [check, setCheck] = useState<CheckView | null>(null);
  const [approval, setApproval] = useState<ApprovalView | null>(null);
  const [merge, setMerge] = useState<MergeView | null>(null);
  const [serverTime, setServerTime] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const lastId = useRef<string | null>(null);
  const decidedIds = useRef(new Set<string>()); // approvals decided in this tab; older poll answers must not undo them
  const finished = mission ? FINISHED_STATUSES.includes(mission.status) : false;

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let done = false;

    async function load() {
      if (!alive || done || document.hidden) return;
      try {
        const url = `/api/ops/missions/${encodeURIComponent(id)}` + (lastId.current ? `?after=${lastId.current}` : "");
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { message?: string } | null;
          if (res.status === 404 || res.status === 400) {
            if (alive) setProblem(err?.message ?? "No such mission.");
            done = true;
            return;
          }
          throw new Error(String(res.status));
        }
        const data = (await res.json()) as MissionDetailResponse;
        if (!alive) return;
        // A poll that started before our POST committed can still say "pending". Ignore that approval (and its status).
        const stale = data.approval?.status === "pending" && decidedIds.current.has(data.approval.id);
        if (data.events.length > 0) {
          lastId.current = data.events[data.events.length - 1].id;
          setEvents((prev) => [...prev, ...data.events]);
        }
        if (!stale) setMission(data.mission);
        setFindings(data.findings);
        setScores(data.scores ?? []);
        setScouts(data.scouts ?? []);
        setMerge(data.merge ?? null);
        setAgentTasks(data.agentTasks ?? []);
        setMenuItems(data.menuItems ?? []);
        setPricePlan(data.pricePlan ?? null);
        setForecast(data.forecast ?? null);
        setDraft(data.draft ?? null);
        setCheck(data.check ?? null);
        if (!stale) setApproval(data.approval ?? null);
        setServerTime(data.serverTime);
        setFailed(false);
        if (FINISHED_STATUSES.includes(data.mission.status)) done = true;
      } catch {
        if (alive) setFailed(true);
      }
    }
    function schedule() {
      if (!alive || done) return;
      timer = setTimeout(async () => {
        await load();
        schedule();
      }, OPS_LIMITS.pollMs);
    }
    function onVisible() {
      if (!document.hidden && !done) load(); // catch up at once
    }

    load().then(schedule);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [id]);

  const cost = mission ? Math.max(mission.costUsd, events.reduce((s, e) => s + e.costUsd, 0)) : 0;
  const lastAt = events.length > 0 ? events[events.length - 1].createdAt : mission?.startedAt ?? null;
  const stalled =
    mission?.status === "running" &&
    serverTime !== null &&
    lastAt !== null &&
    Date.parse(serverTime) - Date.parse(lastAt) > OPS_LIMITS.stalledAfterMs;

  // Feed prefix: which scout a line came from. Region label, or the focus when every scout has the same region.
  const sameRegion = scouts.length > 1 && scouts.every((s) => s.region === scouts[0].region);
  const scoutName = new Map(scouts.map((s) => [s.taskId, (sameRegion && s.focus) || s.regionLabel]));
  const anyRunning = scouts.some((s) => s.status === "running");
  const keptTitle = (id: string) => findings.find((f) => f.id === id)?.title ?? "another lead";

  return (
    <main className={styles.page} style={opsVars}>
      <p className={styles.note}>
        <Link className={styles.link} href="/ops">
          Back to missions
        </Link>
      </p>

      {problem && (
        <p role="alert" className={styles.error}>
          {problem}
        </p>
      )}
      {!mission && !problem && <p className={styles.note}>Loading.</p>}
      {failed && (
        <p role="alert" className={styles.warn}>
          Could not reach the server. Showing what was loaded so far.
        </p>
      )}

      {mission && (
        <>
          <h1 className={styles.h1} data-testid="mission-title">
            {mission.title}
            {mission.isDemo && <span className={styles.badge}>demo</span>}
          </h1>
          <div className={styles.facts}>
            <StatusBadge status={mission.status} />
            <span data-testid="cost">Cost ${cost.toFixed(4)}</span>
            <span data-testid="leads">Leads {findings.length > 0 ? findings.length : mission.leadCount}</span>
            <span>Created {new Date(mission.createdAt).toLocaleString()}</span>
            <Link className={styles.link} href={replayPagePath(mission.id)} data-testid="replay-link">
              Replay
            </Link>
          </div>
          <p className={styles.note}>Request: {mission.prompt}</p>

          {mission.status === "queued" && (
            <p className={styles.warn} data-testid="queued-note">
              Waiting for the worker. Start it in agents/ with: {OPS_LIMITS.workerCommand} (add --fake for a $0 demo
              run)
            </p>
          )}
          {stalled && (
            <p role="alert" className={styles.warn} data-testid="stalled">
              Stalled: running, but no new event for over {Math.round(OPS_LIMITS.stalledAfterMs / 60000)} minutes.
              Check that the worker is still running.
            </p>
          )}
          {!finished && mission.status !== "queued" && !stalled && (
            <p className={styles.note}>Updating every {OPS_LIMITS.pollMs / 1000} seconds while this tab is visible.</p>
          )}

          <ScoutStrip scouts={scouts} />
          <AgentTaskStrip tasks={agentTasks} />

          <h2 className={styles.h2}>Event feed</h2>
          {events.length === 0 && <p className={styles.note}>No events yet.</p>}
          <ol className={styles.feed} aria-live="polite" aria-label="Event feed" data-testid="feed">
            {events.map((e) => (
              <li key={e.id} className={e.type === "error" ? styles.isError : undefined} data-testid="event" data-type={e.type}>
                <span className={styles.time}>{new Date(e.createdAt).toLocaleTimeString()}</span>
                <span>{opsAgentLabel(e.agent)}</span>
                <span>{e.type === "error" ? "ERROR" : e.type}</span>
                <span className={styles.summary}>
                  {e.taskId && scoutName.has(e.taskId) && (
                    <span className={styles.scoutTag} data-testid="event-scout">
                      [{scoutName.get(e.taskId)}]{" "}
                    </span>
                  )}
                  {e.summary}
                </span>
              </li>
            ))}
          </ol>

          <h2 className={styles.h2}>Leads{merge === null && anyRunning ? " (found so far)" : ""}</h2>
          {merge !== null && (
            <div className={styles.note} data-testid="duplicates-merged">
              {merge.duplicates.length} {merge.duplicates.length === 1 ? "duplicate" : "duplicates"} merged
              {merge.duplicates.length > 0 && (
                <details>
                  <summary>Show merged duplicates</summary>
                  <ul className={styles.dupList}>
                    {merge.duplicates.map((d) => (
                      <li key={d.id} data-testid="duplicate">
                        {d.title || "(untitled)"} - merged into {keptTitle(d.duplicateOf)} ({d.rule})
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          <FindingsTable findings={findings} scores={scores} />

          {pricePlan ? (
            <section id={OPS_SECTION_IDS.pricePlan} aria-label="Price plan" tabIndex={-1}>
              <h2 className={styles.h2}>
                Price plan for {pricePlan.leadName}
                {pricePlan.city ? ` (${pricePlan.city})` : ""}
              </h2>
              <PricePlanTable plan={pricePlan} />
            </section>
          ) : (
            !finished &&
            mission.status !== "queued" && (
              <p className={styles.note} data-testid="price-plan-pending">
                No price plan yet.
              </p>
            )
          )}

          {forecast ? (
            <section id={OPS_SECTION_IDS.forecast} aria-label="Forecast" tabIndex={-1}>
              <h2 className={styles.h2}>Forecast for {forecast.leadName}</h2>
              <ForecastPanel forecast={forecast} />
            </section>
          ) : finished && pricePlan ? (
            <p className={styles.note} data-testid="forecast-missing">
              {FORECAST_NOT_SAVED}
            </p>
          ) : (
            !finished &&
            mission.status !== "queued" && (
              <p className={styles.note} data-testid="forecast-pending">
                No forecast yet.
              </p>
            )
          )}

          {draft ? (
            <section id={OPS_SECTION_IDS.draft} aria-label="Draft">
              <h2 className={styles.h2}>Application for {draft.leadName}</h2>
              <DraftPanel draft={draft} pricePlan={pricePlan} forecast={forecast} />
            </section>
          ) : finished && pricePlan ? (
            <p className={styles.note} data-testid="draft-missing">
              {DRAFT_NOT_SAVED}
            </p>
          ) : (
            !finished &&
            mission.status !== "queued" && (
              <p className={styles.note} data-testid="draft-pending">
                No draft yet.
              </p>
            )
          )}

          {check ? (
            <section id="check" aria-label="Check">
              <h2 className={styles.h2}>Check</h2>
              <CheckPanel check={check} draft={draft} />
            </section>
          ) : (
            finished &&
            draft && (
              <p className={styles.note} data-testid="check-missing">
                {CHECK_NOT_SAVED}
              </p>
            )
          )}

          {approval && (
            <section id="approval" aria-label="Approval">
              <h2 className={styles.h2}>Approval</h2>
              <ApprovalPanel
                approval={approval}
                draft={draft}
                onDecided={(a, status) => {
                  decidedIds.current.add(a.id);
                  setApproval(a);
                  setMission((m) => (m ? { ...m, status } : m));
                }}
              />
            </section>
          )}

          {menuItems.length > 0 && (
            <>
              <h2 className={styles.h2}>Menu prices collected ({menuItems.length})</h2>
              <MenuItemsList items={menuItems} />
            </>
          )}
        </>
      )}
    </main>
  );
}
