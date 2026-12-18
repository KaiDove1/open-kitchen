"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { CafeRole } from "@/lib/contracts/cafe";
import {
  CAFE_LOOK,
  readCafeAppearanceOverrides,
  resetCafeLook,
  setCafeLookField,
  writeCafeAppearanceOverrides,
  type CafeAppearance,
  type CafeAppearanceOverrides,
  type CafeLookField,
} from "@/lib/contracts/cafeLook";

export type CafeLooks = {
  overrides: CafeAppearanceOverrides;
  setField: <F extends CafeLookField>(role: CafeRole, field: F, value: CafeAppearance[F]) => void;
  reset: (role: CafeRole) => void;
};

const NONE: CafeAppearanceOverrides = {};
const listeners = new Set<() => void>();
let chosen: CafeAppearanceOverrides | null = null;
let cachedRaw: string | null | undefined;
let cachedValue: CafeAppearanceOverrides = NONE;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(CAFE_LOOK.storageKey);
  } catch {
    return null;
  }
}

function getSnapshot(): CafeAppearanceOverrides {
  if (chosen) return chosen;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedValue = raw === null ? NONE : readCafeAppearanceOverrides(window.localStorage);
  }
  return cachedValue;
}

function getServerSnapshot(): CafeAppearanceOverrides {
  return NONE;
}

function commit(update: (current: CafeAppearanceOverrides) => CafeAppearanceOverrides) {
  chosen = update(getSnapshot());
  writeCafeAppearanceOverrides(window.localStorage, chosen);
  listeners.forEach((listener) => listener());
}

export function useCafeLooks(): CafeLooks {
  const overrides = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setField = useCallback<CafeLooks["setField"]>(
    (role, field, value) => commit((current) => setCafeLookField(current, role, field, value)),
    [],
  );
  const reset = useCallback((role: CafeRole) => commit((current) => resetCafeLook(current, role)), []);

  return useMemo(() => ({ overrides, setField, reset }), [overrides, setField, reset]);
}
