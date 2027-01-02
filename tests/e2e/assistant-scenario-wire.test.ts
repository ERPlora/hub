// @vitest-environment node
// What one conversation of a scenario cost on the wire: the rounds the page sent, how many times the model asked for an app's definitions, and the errors the tools answered it, by code.
import { describe, expect, it } from 'vitest';

import { addWire, NO_WIRE, wireOf } from './assistant-scenario-wire';

const sse = (...frames: unknown[]): string => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
const done = (pending: { call_id: string; name: string }[], append: unknown[] = []) => sse({ type: 'done', append, pending: pending.map((asked) => ({ ...asked, arguments: '{}' })) });
const tool = (id: string, content: unknown) => ({ role: 'tool', tool_call_id: id, content: JSON.stringify(content) });

describe('wireOf', () => {
  it("counts the rounds, the definitions asked for and the errors its tools answered, by code", () => {
    const bodies = [
      done([{ call_id: 'd1', name: 'hub_describe' }, { call_id: 'w1', name: 'hub_write' }]),
      done([{ call_id: 'd2', name: 'hub_describe' }, { call_id: 'w2', name: 'hub_write' }, { call_id: 'w3', name: 'hub_write' }]),
      done([]),
    ];
    const sent = [
      JSON.stringify({ messages: [tool('old', { error: { code: 'conflict' } })] }),
      JSON.stringify({ messages: [tool('w1', { error: { code: 'invalid_payload' } })] }),
      JSON.stringify({
        messages: [
          tool('w1', { error: { code: 'invalid_payload' } }),
          tool('w2', { error: { code: 'permission_denied' } }),
          tool('w3', { error: { code: 'base.assistant_not_confirmed' } }),
          tool('d2', 'type X = {}'),
        ],
      }),
    ];
    // An error of a call from an earlier message is not this turn's; a write the person said no to is no error.
    expect(wireOf(bodies, sent)).toEqual({ rounds: 3, describes: 2, apiErrors: { invalid_payload: 1, permission_denied: 1 } });
  });
});

describe('addWire', () => {
  it('adds the turns of one conversation up', () => {
    const one = { rounds: 2, describes: 1, apiErrors: { invalid_payload: 1 } };
    const two = { rounds: 3, describes: 0, apiErrors: { invalid_payload: 2, conflict: 1 } };
    expect(addWire(addWire(NO_WIRE, one), two)).toEqual({ rounds: 5, describes: 1, apiErrors: { invalid_payload: 3, conflict: 1 } });
    expect(NO_WIRE).toEqual({ rounds: 0, describes: 0, apiErrors: {} });
  });
});
