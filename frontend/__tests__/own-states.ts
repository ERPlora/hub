// What a guardrail over how the screens read a live state (frontend/live-loading.test.ts, frontend/live-error.test.ts)
// holds against the states it lists as not a live read, each with what it is.

/** `unexplained`, what was found and no entry of `own` explains; `stale`, each entry of `own` no longer found. */
export function againstOwnStates(found: readonly string[], own: Readonly<Record<string, string>>) {
  return {
    unexplained: found.filter((state) => !(state in own)),
    stale: Object.keys(own).filter((state) => !found.includes(state)),
  };
}
