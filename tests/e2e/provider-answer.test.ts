// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { call, text } from './provider-answer';

interface Frame {
  choices: { delta: { content?: string; tool_calls?: { function: { name?: string; arguments?: string } }[] }; finish_reason: string | null }[];
}

describe('provider answers', () => {
  it('streams text in pieces and ends in stop', () => {
    const answer = text('An answer');
    const frames = answer.frames as Frame[];
    expect(frames.flatMap((frame) => frame.choices.map((choice) => choice.delta.content ?? '')).join('')).toBe('An answer');
    expect(frames.at(-2)?.choices[0].finish_reason).toBe('stop');
  });

  it('streams a tool name and its arguments with tool_calls as the finish reason', () => {
    const answer = call('record_expense', { number: 'F-1' });
    const frames = answer.frames as Frame[];
    const pieces = frames.flatMap((frame) => frame.choices.flatMap((choice) => choice.delta.tool_calls ?? []));
    expect(pieces.map((piece) => piece.function.name ?? '').join('')).toBe('record_expense');
    expect(pieces.map((piece) => piece.function.arguments ?? '').join('')).toBe('{"number":"F-1"}');
    expect(frames.at(-2)?.choices[0].finish_reason).toBe('tool_calls');
  });
});
