import { describe, expect, it } from 'vitest';

import type { Step } from '../operations/document';
import { correctedReasons } from './stepReasons';

const task = (over: Record<string, unknown> = {}): Step => ({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Call', notes: 'Soon' }, ...over }) as Step;

describe('correctedReasons: the reasons of a step that a change of it corrects', () => {
  const KEYS = ['steps', 'steps.0.command.operation', 'steps.0.params.title', 'steps.0.params.notes', 'steps.1.command.operation', 'trigger.event'];

  it('the datum that changed, however the server names it, and none of the others', () => {
    expect(correctedReasons(KEYS, 0, { before: task({ operation: '' }), after: task() })).toEqual(['steps.0.command.operation']);
    expect(correctedReasons(KEYS, 0, { before: task(), after: task({ params: { title: 'Ring', notes: 'Soon' } }) })).toEqual(['steps.0.params.title']);
  });

  it('the same datum of another step keeps its reason', () => {
    expect(correctedReasons(KEYS, 1, { before: task({ operation: '' }), after: task() })).toEqual(['steps.1.command.operation']);
  });

  it('a datum written again as it was corrects nothing', () => {
    expect(correctedReasons(KEYS, 0, { before: task(), after: task() })).toEqual([]);
  });

  it('a reason about a whole list goes when anything of the list changes', () => {
    const ask = (tools: string[]): Step => ({ id: 's1', kind: 'assistant', prompt: 'Read it', tools, mode: 'ask', max_rounds: 6 }) as Step;
    expect(correctedReasons(['steps.0.tools', 'steps.0.prompt'], 0, { before: ask([]), after: ask(['task.task.create']) })).toEqual(['steps.0.tools']);
  });
});
