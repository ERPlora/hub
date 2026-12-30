// @vitest-environment node
// The marker `E2E-NOTE` of the assistant's e2e provider: a working note in English beside its read, whatever the
// person's language, then the answer in the turn's language with what the read gave.
import { describe, expect, it } from 'vitest';

import { answerTo } from './assistant-provider';
import { ENGLISH_NOTE, NOTE_ANSWER, noteAnswer } from './provider-note';

type Frame = { choices: { delta: { content?: string; tool_calls?: { function: { name?: string } }[] } }[] };
const said = (frames: unknown[]) => (frames as Frame[]).flatMap((f) => f.choices.map((c) => c.delta.content ?? '')).join('');
const named = (frames: unknown[]) =>
  (frames as Frame[]).flatMap((f) => f.choices.flatMap((c) => c.delta.tool_calls ?? [])).map((p) => p.function.name ?? '').join('');

const spanish = { role: 'system', content: 'You are the assistant.\nAnswer in Spanish, short and plain.' };
const question = { role: 'user', content: 'E2E-NOTE ¿Cuántos artículos tengo?' };

describe('E2E-NOTE', () => {
  it('first writes its note in English beside the read, also in a Spanish turn', () => {
    const answer = answerTo([spanish, question]);
    expect(said(answer.frames)).toBe(ENGLISH_NOTE);
    expect(named(answer.frames)).toBe('demo__item__list');
  });

  it('once the read is back, answers in the turn’s language with how many items it listed', () => {
    const asked = { role: 'assistant', content: '', tool_calls: [{ id: 'r1', type: 'function', function: { name: 'demo__item__list', arguments: '{}' } }] };
    const result = { role: 'tool', tool_call_id: 'r1', content: '{"rows":[{"id":"a"},{"id":"b"}]}' };
    expect(said(answerTo([spanish, question, asked, result]).frames)).toBe(NOTE_ANSWER.es(2));
  });

  it('answers nothing to a question without its marker', () => {
    expect(noteAnswer({ question: 'hola', language: 'es', results: [] })).toBeUndefined();
  });
});
