"use client";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { CafeSendActions } from "@/lib/contracts/cafeMenu";
import type {
  MissionListResponse,
  NewMissionRequest,
  NewMissionResponse,
  OpsErrorResponse,
} from "@/lib/contracts/ops";

const MISSIONS_PATH = "/api/ops/missions";

async function readError(res: Response): Promise<OpsErrorResponse> {
  const err = (await res.json().catch(() => null)) as OpsErrorResponse | null;
  return err ?? { error: "invalid", message: `The server answered ${res.status}.` };
}

export function useCafeSendActions(): CafeSendActions {
  const router = useRouter();
  return useMemo<CafeSendActions>(
    () => ({
      loadStatus: async (): Promise<MissionListResponse | OpsErrorResponse> => {
        try {
          const res = await fetch(MISSIONS_PATH, { cache: "no-store" });
          if (!res.ok) return await readError(res);
          return (await res.json()) as MissionListResponse;
        } catch {
          return { error: "invalid", message: "Could not reach the server." };
        }
      },
      start: async (body: NewMissionRequest): Promise<NewMissionResponse | OpsErrorResponse> => {
        try {
          const res = await fetch(MISSIONS_PATH, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (res.status === 201) return (await res.json()) as NewMissionResponse;
          return await readError(res);
        } catch {
          return { error: "invalid", message: "Could not reach the server." };
        }
      },
      openMission: (missionId: string) => router.push(`/ops/${encodeURIComponent(missionId)}`),
    }),
    [router],
  );
}
