import type { State } from "./state";

// Both State and BaseScheduler are public. Keep the mount identity off their
// instances so custom schedulers can use their own fields.
const generations = new WeakMap<State, number>();

export function generationOf(state: State): number {
  return generations.get(state) ?? 0;
}

export function invalidate(state: State): void {
  generations.set(state, generationOf(state) + 1);
}
