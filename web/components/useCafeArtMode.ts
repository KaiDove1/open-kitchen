"use client";
import { useCallback, useSyncExternalStore } from "react";
import {
  CAFE_ART,
  readCafeArtMode,
  toggleCafeArtMode,
  writeCafeArtMode,
  type CafeArtMode,
} from "@/lib/contracts/cafeLook";

const listeners = new Set<() => void>();
let chosen: CafeArtMode | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getServerSnapshot(): CafeArtMode {
  return CAFE_ART.defaultMode;
}

export function useCafeArtMode(override: CafeArtMode | null = null): [CafeArtMode, () => void] {
  const getSnapshot = useCallback(
    (): CafeArtMode => chosen ?? readCafeArtMode(window.localStorage, override),
    [override],
  );
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    chosen = toggleCafeArtMode(getSnapshot());
    writeCafeArtMode(window.localStorage, chosen);
    listeners.forEach((listener) => listener());
  }, [getSnapshot]);

  return [mode, toggle];
}
