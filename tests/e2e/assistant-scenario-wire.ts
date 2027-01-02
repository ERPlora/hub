// What one conversation of a scenario cost on the wire: the rounds the page sent, how many times the model asked for an
// app's definitions (`hub_describe`) and the errors its tools answered it, by code. The page sends what its tools
// answered with the next round, together with the whole conversation, so only the answers to this turn's calls count.
// A write the person said no to is no error. Pure, so Vitest proves it (assistant-scenario-wire.test.ts).
import { errorCode, pendingOf, resultsOf } from './assistant-browser-turn.ts';

export interface Wire {
  rounds: number;
  describes: number;
  apiErrors: Record<string, number>;
}

export const NO_WIRE: Wire = { rounds: 0, describes: 0, apiErrors: {} };

const NOT_ERRORS = new Set(['', 'base.assistant_not_confirmed']);

function counted(codes: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const code of codes.filter((one) => !NOT_ERRORS.has(one))) counts[code] = (counts[code] ?? 0) + 1;
  return counts;
}

/** One owner message: its rounds (`bodies`), and the conversations the page sent with them (`sent`). */
export function wireOf(bodies: string[], sent: string[]): Wire {
  const asked = pendingOf(bodies);
  const results = resultsOf(sent);
  const answered = asked.flatMap((call) => (results.has(call.call_id) ? [results.get(call.call_id) ?? ''] : []));
  return {
    rounds: bodies.length,
    describes: asked.filter((call) => call.name === 'hub_describe').length,
    apiErrors: counted(answered.map(errorCode)),
  };
}

export function addWire(a: Wire, b: Wire): Wire {
  const apiErrors = { ...a.apiErrors };
  for (const [code, count] of Object.entries(b.apiErrors)) apiErrors[code] = (apiErrors[code] ?? 0) + count;
  return { rounds: a.rounds + b.rounds, describes: a.describes + b.describes, apiErrors };
}
