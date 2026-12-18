"use client";
// The replay page: fetches the bundle once, then hands it to the shared ReplayPlayer. No polling, no model calls.
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  REPLAY_VIEW_PARAM,
  REPLAY_TEXT,
  parseReplayView,
  replayApiPath,
  type ReplayBundle,
} from "@/lib/contracts/replay";
import { CAFE_ART, parseCafeArtParam } from "@/lib/contracts/cafeLook";
import { FINISHED_STATUSES, type OpsErrorResponse } from "@/lib/contracts/ops";
import ReplayPlayer from "@/components/ReplayPlayer";
import { useCafeSendActions } from "./sendActions";
import { opsVars } from "../../vars";
import styles from "../../ops.module.css";

// Keyed by id, so moving to another mission starts with fresh bundle, t and problem.
export default function ReplayView() {
  const { id } = useParams<{ id: string }>();
  return <ReplayBody key={id} id={id} />;
}

function ReplayBody({ id }: { id: string }) {
  const [bundle, setBundle] = useState<ReplayBundle | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const sendActions = useCafeSendActions();

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(replayApiPath(id), { cache: "no-store", signal: controller.signal });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as OpsErrorResponse | null;
          if (!cancelled) setProblem(err?.message ?? `Could not load the replay (${res.status}).`);
          return;
        }
        const data = (await res.json()) as ReplayBundle;
        if (!cancelled) setBundle(data);
      } catch {
        if (!cancelled) setProblem("Could not reach the server.");
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id]);

  return (
    <main className={styles.page} style={opsVars}>
      <p className={styles.note}>
        <Link className={styles.link} href={`/ops/${encodeURIComponent(id)}`}>
          Back to mission
        </Link>
      </p>
      {problem && (
        <p role="alert" className={styles.error}>
          {problem}
        </p>
      )}
      {!bundle && !problem && <p className={styles.note}>Loading.</p>}
      {bundle && (
        <ReplayPlayer
          bundle={bundle}
          initialView={parseReplayView(searchParams.get(REPLAY_VIEW_PARAM))}
          showStats={searchParams.has("stats")}
          showCost
          artOverride={parseCafeArtParam(searchParams.get(CAFE_ART.param))}
          sendActions={sendActions}
          statusNote={
            FINISHED_STATUSES.includes(bundle.mission.status)
              ? null
              : { text: REPLAY_TEXT.notFinished, testId: "replay-not-finished" }
          }
        />
      )}
    </main>
  );
}
