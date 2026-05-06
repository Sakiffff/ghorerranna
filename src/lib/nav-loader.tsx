import { useEffect, useSyncExternalStore } from "react";

type State = { target: string | null; startedAt: number; readyFor: string | null };
let state: State = { target: null, startedAt: 0, readyFor: null };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function startNavLoader(target: string) {
  state = { target, startedAt: Date.now(), readyFor: null };
  emit();
}

export function stopNavLoader() {
  state = { target: null, startedAt: 0, readyFor: null };
  emit();
}

/** A route signals that its content (incl. first data fetch) has finished. */
export function markNavReady(path: string) {
  if (state.readyFor === path) return;
  state = { ...state, readyFor: path };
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

/**
 * Routes call this with their "is everything ready to show?" boolean.
 * When `ready` becomes true after navigation, the overlay hides.
 * Pass the path this route corresponds to (e.g. "/", "/cart").
 */
export function useReportNavReady(path: string, ready: boolean) {
  useEffect(() => {
    if (ready) markNavReady(path);
  }, [path, ready]);
}
