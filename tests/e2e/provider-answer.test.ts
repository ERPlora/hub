// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { call, handedOver, text } from './provider-answer';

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

  it('hands its words over with the step’s `answer` tool when the turn offers it, and leaves any other turn as it is', () => {
    const offered = [{ type: 'function', function: { name: 'answer' } }];
    const frames = handedOver(text('Hi Ana,\nsee you at 21:00', 250), offered).frames as Frame[];
    const pieces = frames.flatMap((frame) => frame.choices.flatMap((choice) => choice.delta.tool_calls ?? []));
    expect(pieces.map((piece) => piece.function.name ?? '').join('')).toBe('answer');
    expect(JSON.parse(pieces.map((piece) => piece.function.arguments ?? '').join(''))).toEqual({ text: 'Hi Ana,\nsee you at 21:00' });
    const [words, asked, down] = [text('An answer'), call('demo__item__list', {}), { status: 500, frames: [], delayMs: 0 }];
    expect(handedOver(words, [])).toBe(words);
    expect(handedOver(words, undefined)).toBe(words);
    expect(handedOver(asked, offered)).toBe(asked);
    expect(handedOver(down, offered)).toBe(down);
  });
});
