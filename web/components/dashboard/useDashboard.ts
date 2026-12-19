"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MissionDetailResponse, MissionListResponse } from "@/lib/contracts/ops";
import type { ScoreboardView } from "@/lib/contracts/scoreboard";

const FAST_MS = 3000;
const SLOW_MS = 10000;
const RECENT_DETAILS = 8;

export type DashboardData = {
  missions: MissionListResponse | null;
  scoreboard: ScoreboardView | null;
  details: Record<string, MissionDetailResponse>;
  focusId: string | null;
  failed: boolean;
  updatedAt: number | null;
  reload: () => void;
};

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

function pickFocus(list: MissionListResponse): string | null {
  const byStatus = (status: string) => list.missions.find((m) => m.status === status);
  return (byStatus("running") ?? byStatus("waiting_approval") ?? list.missions.find((m) => m.status !== "queued") ?? list.missions[0])?.id ?? null;
}

export function useDashboard(): DashboardData {
  const [missions, setMissions] = useState<MissionListResponse | null>(null);
  const [scoreboard, setScoreboard] = useState<ScoreboardView | null>(null);
  const [details, setDetails] = useState<Record<string, MissionDetailResponse>>({});
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const cache = useRef(new Map<string, MissionDetailResponse>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadRef = useRef<() => Promise<void>>(async () => {});

  const load = useCallback(async () => {
    const [list, board] = await Promise.all([
      getJson<MissionListResponse>("/api/ops/missions"),
      getJson<ScoreboardView>("/api/ops/scoreboard"),
    ]);
    if (!list) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setMissions(list);
    if (board) setScoreboard(board);

    const wanted = new Set<string>();
    list.missions.filter((m) => m.status !== "queued").slice(0, RECENT_DETAILS).forEach((m) => wanted.add(m.id));
    list.missions.filter((m) => m.status === "waiting_approval").forEach((m) => wanted.add(m.id));
    const stale = list.missions.filter((m) => {
      if (!wanted.has(m.id)) return false;
      const cached = cache.current.get(m.id);
      return !cached || cached.mission.status !== m.status || m.status === "running";
    });
    const fetched = await Promise.all(stale.map((m) => getJson<MissionDetailResponse>(`/api/ops/missions/${encodeURIComponent(m.id)}`)));
    fetched.forEach((d) => d && cache.current.set(d.mission.id, d));
    setDetails(Object.fromEntries([...cache.current].filter(([id]) => wanted.has(id))));
    setUpdatedAt(Date.now());
  }, []);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    let alive = true;
    const loop = async () => {
      if (!document.hidden) await loadRef.current();
      if (!alive) return;
      const active = [...cache.current.values()].some((d) => d.mission.status === "running" || d.mission.status === "queued");
      timer.current = setTimeout(loop, active ? FAST_MS : SLOW_MS);
    };
    timer.current = setTimeout(loop, 0);
    return () => {
      alive = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const reload = useCallback(() => {
    loadRef.current();
  }, []);

  return { missions, scoreboard, details, focusId: missions ? pickFocus(missions) : null, failed, updatedAt, reload };
}
