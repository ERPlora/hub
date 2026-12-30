// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { answerTo } from './assistant-provider';
import { withoutManual } from './provider-manual';

const user = (content: string) => ({ role: 'user', content });
const asked = (id: string, name: string) => ({ role: 'assistant', content: '', tool_calls: [{ id, function: { name } }] });
const result = (id: string, content: object) => ({ role: 'tool', tool_call_id: id, content: JSON.stringify(content) });
const MANUAL = [asked('manual_1', 'base__help__get'), result('manual_1', { app_manual: { app: 'demo', tasks: {} } })];

describe('withoutManual', () => {
  it('leaves out the manual the Hub reads ahead of the model, its call and its result', () => {
    expect(withoutManual([user('hi'), ...MANUAL])).toEqual([user('hi')]);
  });

  it('keeps a call of the model, also one of the help and one whose result carries a manual beside it', () => {
    const kept = [user('hi'), asked('c1', 'base__help__get'), result('c1', { flows: [] }), asked('c2', 'demo__item__list'), result('c2', { rows: [], app_manual: {} })];
    expect(withoutManual(kept)).toEqual(kept);
  });

  it('a script goes on from its own first step when the manual came first', () => {
    const answer = JSON.stringify(answerTo(withoutManual([user('E2E-CHAIN Café'), ...MANUAL])));
    expect(answer).toContain('demo__item__list');
  });
});
