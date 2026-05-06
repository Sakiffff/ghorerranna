import { useEffect, useSyncExternalStore } from "react";

type State = { target: string | null; startedAt: number; inflight: number };
let state: State = { target: null, startedAt: 0, inflight: 0 };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function startNavLoader(target: string) {
  state = { ...state, target, startedAt: Date.now() };
  emit();
}

export function stopNavLoader() {
  state = { ...state, target: null, startedAt: 0 };
  emit();
}

export function useNavLoader() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}

/** Patch global fetch once to track in-flight request count. */
let patched = false;
export function installFetchTracker() {
  if (patched || typeof window === "undefined" || !window.fetch) return;
  patched = true;
  const orig = window.fetch.bind(window);
  window.fetch = (...args: Parameters<typeof fetch>) => {
    state = { ...state, inflight: state.inflight + 1 };
    emit();
    const done = () => {
      state = { ...state, inflight: Math.max(0, state.inflight - 1) };
      emit();
    };
    return orig(...args).then(
      (r) => { done(); return r; },
      (e) => { done(); throw e; },
    );
  };
}

/** Manual override: routes can call this when their data is settled. */
export function useReportNavReady(_path: string, _ready: boolean) {
  // kept for forward compat; current detection uses fetch tracker
  useEffect(() => {}, []);
}
