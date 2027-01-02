import { describe, expect, it } from 'vitest';

import { call, calls, handedOver, text, throughTheAgent, throughThePage } from './provider-answer';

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

describe('throughThePage', () => {
  const PAGE = named('hub_describe', 'hub_read', 'hub_write', 'hub_find', 'screen_read');
  const INDEXED = [
    { role: 'system', content: "Rules.\n\nAlways answer in the person's language: Spanish.\n\ndemo: item(add_line!, create!, list, open_count) [help]" },
    { role: 'user', content: 'Go on' },
  ];

  it('asks for an operation with the tools of the assistant of the browser: a write its index marks, by hub_write', () => {
    expect(asked(throughThePage(calls([['demo__item__list', {}], ['demo__item__open_count', {}]]), INDEXED, PAGE))).toEqual([
      ['hub_read', { operation: 'demo.item.list', input: {} }],
      ['hub_read', { operation: 'demo.item.open_count', input: {} }],
    ]);
    expect(asked(throughThePage(call('demo__item__add_line', { id: 'i1', text: 'Café' }), INDEXED, PAGE))).toEqual([
      ['hub_write', { operation: 'demo.item.add_line', input: { id: 'i1', text: 'Café' }, summary: 'demo.item.add_line' }],
    ]);
  });

  it('leaves a turn that does not offer them, and the tools of the page, as they are', () => {
    const plain = call('demo__item__create', { name: 'x' });
    expect(throughThePage(plain, INDEXED, AGENT)).toBe(plain);
    const onThePage = call('run_block', { request: 'Sales' });
    expect(throughThePage(onThePage, INDEXED, PAGE)).toBe(onThePage);
  });
});
