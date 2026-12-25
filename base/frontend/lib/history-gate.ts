// A router's history with a gate in front of its listeners: a step the gate does not let through reaches neither the
// router nor Ionic, as if the browser had not moved. It wraps the history before the router is made with it, since both
// listen from then on.
import type { RouterHistory } from 'vue-router';

type NavigationCallback = Parameters<RouterHistory['listen']>[0];
export type HistoryMove = Parameters<NavigationCallback>[2];

export interface HistoryGate {
  /** Does this step reach the listeners? Asked once per step, with the history already on the new entry. */
  lets: (move: HistoryMove) => boolean;
}

const gates = new WeakMap<RouterHistory, HistoryGate>();

/** Puts the gate, open, on `history` and gives the same history back. */
export function gated(history: RouterHistory): RouterHistory {
  const gate: HistoryGate = { lets: () => true };
  const listeners = new Set<NavigationCallback>();
  history.listen((to, from, move) => {
    if (!gate.lets(move)) return;
    for (const listener of [...listeners]) listener(to, from, move);
  });
  history.listen = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  gates.set(history, gate);
  return history;
}

export function gateOf(history: RouterHistory): HistoryGate {
  const gate = gates.get(history);
  if (!gate) throw new Error('This history has no gate: make the router with gated(history).');
  return gate;
}
