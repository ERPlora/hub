import { describe, expect, it } from 'vitest';

import { call, handedOver, text, throughTheAgent } from './provider-answer';

const named = (...names: string[]) => names.map((name) => ({ type: 'function', function: { name } }));
const AGENT = named('describe', 'read', 'write', 'answer');
const TOLD = [
  { role: 'system', content: 'Your operations:\ntask.task.create: {"kind":"command","input":{}}\ntask.task.list: {"kind":"query","input":{}}' },
  { role: 'user', content: 'Go on' },
];

/** The calls of an answer, put together from its frames. */
function asked(answer: ReturnType<typeof text>): [string, unknown][] {
  const deltas = (answer.frames as { choices: { delta: { tool_calls?: { function: { name?: string; arguments: string } }[] } }[] }[])
    .flatMap((frame) => frame.choices)
    .flatMap((choice) => choice.delta.tool_calls ?? []);
  return deltas.flatMap((delta, index) => (delta.function.name ? [[delta.function.name, JSON.parse(deltas[index + 1].function.arguments)] as [string, unknown]] : []));
}

describe('throughTheAgent', () => {
  it('asks for an operation with the tool of the agent that runs it', () => {
    expect(asked(throughTheAgent(call('task__task__create', { title: 'Call Ana' }), TOLD, AGENT))).toEqual([
      ['write', { operation: 'task.task.create', input: { title: 'Call Ana' } }],
    ]);
    expect(asked(throughTheAgent(call('task__task__list', {}), TOLD, AGENT))).toEqual([['read', { operation: 'task.task.list', input: {} }]]);
  });

  it('leaves the assistant, who is offered each operation, and the answer of the agent as they are', () => {
    const plain = call('task__task__create', { title: 'x' });
    expect(throughTheAgent(plain, TOLD, named('task__task__create'))).toBe(plain);
    const answered = handedOver(text('Done.'), AGENT);
    expect(asked(throughTheAgent(answered, TOLD, AGENT))).toEqual([['answer', { text: 'Done.' }]]);
    const words = text('Hi');
    expect(throughTheAgent(words, TOLD, AGENT)).toBe(words);
  });
});
