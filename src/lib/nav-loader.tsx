import { useSyncExternalStore } from "react";

type State = { target: string | null; startedAt: number };
let state: State = { target: null, startedAt: 0 };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function startNavLoader(target: string) {
  state = { target, startedAt: Date.now() };
  emit();
}

export function stopNavLoader() {
  state = { target: null, startedAt: 0 };
  emit();
}

export function getNavLoader() {
  return state;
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
