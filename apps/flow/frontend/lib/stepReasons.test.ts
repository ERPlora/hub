import { describe, expect, it } from 'vitest';

import type { Condition, Step } from '../operations/document';
import { emptyDocument, type FlowDocument } from './document';
import { correctedReasons } from './stepReasons';

const task = (over: Record<string, unknown> = {}): Step => ({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Call', notes: 'Soon' }, ...over }) as Step;
const doc = (...steps: Step[]): FlowDocument => ({ ...emptyDocument(), steps });

describe('correctedReasons: the reasons of a refused save that a change corrects', () => {
  const KEYS = ['steps', 'steps.0.command.operation', 'steps.0.params.title', 'steps.0.params.notes', 'steps.1.command.operation', 'trigger.event'];

  it('the datum that changed, however the server names it, and none of the others', () => {
    expect(correctedReasons(KEYS, doc(task({ operation: '' })), doc(task()))).toEqual(['steps.0.command.operation']);
    expect(correctedReasons(KEYS, doc(task()), doc(task({ params: { title: 'Ring', notes: 'Soon' } })))).toEqual(['steps.0.params.title']);
  });

  it('the same datum of another step keeps its reason', () => {
    expect(correctedReasons(KEYS, doc(task(), task({ operation: '' })), doc(task(), task()))).toEqual(['steps.1.command.operation']);
  });

  it('a datum written again as it was corrects nothing', () => {
    expect(correctedReasons(KEYS, doc(task()), doc(task()))).toEqual([]);
  });

  it('a reason about a whole list goes when anything of the list changes', () => {
    const ask = (tools: string[]): Step => ({ id: 's1', kind: 'assistant', prompt: 'Read it', tools, mode: 'ask', max_rounds: 6 }) as Step;
    expect(correctedReasons(['steps.0.tools', 'steps.0.prompt'], doc(ask([])), doc(ask(['task.task.create'])))).toEqual(['steps.0.tools']);
  });

  it('«Only when…» loses its reason when its conditions change, and the event keeps its own', () => {
    const on = (filter: Condition): FlowDocument => ({ ...emptyDocument(), trigger: { kind: 'event', event: 'sale.sale.completed', filter } });
    const keys = ['trigger.event.event', 'trigger.event.filter', 'steps.0.http.run_if'];
    expect(correctedReasons(keys, on({ '': { eq: 200 } }), on({ 'input.total': { eq: 200 } }))).toEqual(['trigger.event.filter']);
  });
});
