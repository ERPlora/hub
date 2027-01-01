// @vitest-environment node
// The model of the browser's assistant as a script, for the specs that drive its panel with no real model: one round
// of it streamed as the Hub streams it, the tools it asks for or, with none, its answer.
import { describe, expect, it } from 'vitest';

import { parseFrames } from './assistant-battery';
import { heardIn, roundOf, type Turn } from './assistant-browser-script';

describe('roundOf', () => {
  it('streams the calls of a round, each with its id, and asks the page to go on', () => {
    const [done] = parseFrames(roundOf([['hub_read', { operation: 'demo.item.list', input: {} }]], '', 'r1'));
    expect(done).toEqual({
      type: 'done',
      append: [{ role: 'assistant', content: '', tool_calls: [{ id: 'r1-0', type: 'function', function: { name: 'hub_read', arguments: '{"operation":"demo.item.list","input":{}}' } }] }],
      pending: [{ call_id: 'r1-0', name: 'hub_read', arguments: '{"operation":"demo.item.list","input":{}}' }],
      continuation: 'pass',
      web: false,
      sources: [],
    });
  });

  it('streams the answer of a round with no calls, and ends the turn', () => {
    const frames = parseFrames(roundOf([], 'Listo.', 'r2'));
    expect(frames[0]).toEqual({ type: 'text', text: 'Listo.' });
    expect(frames[1]).toMatchObject({ type: 'done', append: [{ role: 'assistant', content: 'Listo.' }], pending: [], continuation: null });
  });
});

describe('heardIn', () => {
  const turn = (messages: Turn['messages']): Turn => ({ messages, index: '', instructions: '', page_tools: [] });

  it('gives what the tools answered the model in the round asked for, parsed, and nothing the person or the model said', () => {
    const seen = [
      turn([{ role: 'user', content: 'Borra la cuenta' }]),
      turn([
        { role: 'user', content: 'Borra la cuenta' },
        { role: 'assistant', content: '' },
        { role: 'tool', content: '{"error":{"code":"permission_denied"},"card_shown":false}' },
      ]),
    ];
    expect(heardIn(seen, 1)).toEqual([{ error: { code: 'permission_denied' }, card_shown: false }]);
    expect(heardIn(seen, 0)).toEqual([]);
  });
});
