// What one conversation of a scenario cost on the wire, the same in both modes of the assistant (assistant-mode.ts): the
// rounds the page sent, how many times the model asked for an app's definitions (`hub_describe`, only in the browser's
// mode) and the errors its tools answered it, by code. The server's rounds append what its tools answered; the browser's
// send it with the next round, together with the whole conversation, so only the answers to this turn's calls count.
// A write the person said no to is no error. Pure, so Vitest proves it (assistant-scenario-wire.test.ts).
import { parseFrames } from './assistant-battery.ts';
import { errorCode, pendingOf, resultsOf } from './assistant-browser-turn.ts';

export interface Wire {
  rounds: number;
  describes: number;
  apiErrors: Record<string, number>;
}

export const NO_WIRE: Wire = { rounds: 0, describes: 0, apiErrors: {} };

const NOT_ERRORS = new Set(['', 'base.assistant_not_confirmed']);

/** What the server's rounds appended as the answers of its tools. */
function appended(bodies: string[]): string[] {
  return bodies
    .flatMap(parseFrames)
    .filter((frame) => frame.type === 'done' && Array.isArray(frame.append))
    .flatMap((frame) => (frame.append as Record<string, unknown>[]).filter((message) => message.role === 'tool').map((message) => String(message.content ?? '')));
}

function counted(codes: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const code of codes.filter((one) => !NOT_ERRORS.has(one))) counts[code] = (counts[code] ?? 0) + 1;
  return counts;
}

/** One owner message: its rounds (`bodies`), and the conversations the browser's page sent with them (`sent`). */
export function wireOf(bodies: string[], sent: string[]): Wire {
  const asked = pendingOf(bodies);
  const results = resultsOf(sent);
  const answered = asked.flatMap((call) => (results.has(call.call_id) ? [results.get(call.call_id) ?? ''] : []));
  return {
    rounds: bodies.length,
    describes: asked.filter((call) => call.name === 'hub_describe').length,
    apiErrors: counted([...appended(bodies), ...answered].map(errorCode)),
  };
}

export function addWire(a: Wire, b: Wire): Wire {
  const apiErrors = { ...a.apiErrors };
  for (const [code, count] of Object.entries(b.apiErrors)) apiErrors[code] = (apiErrors[code] ?? 0) + count;
  return { rounds: a.rounds + b.rounds, describes: a.describes + b.describes, apiErrors };
}
