"use client";
import { useCallback, useSyncExternalStore } from "react";
import {
  CAFE_LINE_TINT,
  readCafeLineTint,
  toggleCafeLineTint,
  writeCafeLineTint,
  type CafeLineTint,
} from "@/lib/contracts/cafeLook";

const listeners = new Set<() => void>();
let chosen: CafeLineTint | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function getServerSnapshot(): CafeLineTint {
  return CAFE_LINE_TINT.defaultMode;
}

function getSnapshot(): CafeLineTint {
  return chosen ?? readCafeLineTint(window.localStorage);
}

export function useCafeLineTint(): [CafeLineTint, () => void] {
  const tint = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    chosen = toggleCafeLineTint(getSnapshot());
    writeCafeLineTint(window.localStorage, chosen);
    listeners.forEach((listener) => listener());
  }, []);

  return [tint, toggle];
}
