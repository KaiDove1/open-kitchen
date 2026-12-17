"use client";
import { useCallback, useSyncExternalStore } from "react";
import {
  CAFE_LIGHTING,
  readCafeLighting,
  toggleCafeLighting,
  writeCafeLighting,
  type CafeLightingMode,
} from "@/lib/contracts/cafeLook";

const listeners = new Set<() => void>();
let chosen: CafeLightingMode | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getSnapshot(): CafeLightingMode {
  return chosen ?? readCafeLighting(window.localStorage);
}

function getServerSnapshot(): CafeLightingMode {
  return CAFE_LIGHTING.defaultMode;
}

export function useCafeLighting(): [CafeLightingMode, () => void] {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    chosen = toggleCafeLighting(getSnapshot());
    writeCafeLighting(window.localStorage, chosen);
    listeners.forEach((listener) => listener());
  }, []);

  return [mode, toggle];
}
