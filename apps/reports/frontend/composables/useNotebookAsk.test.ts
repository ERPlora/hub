import { reactive } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { block } from '../__tests__/fixtures';
import { type NotebookAssistant, useNotebookAsk } from './useNotebookAsk';

type Bubble = NotebookAssistant['state']['thread']['bubbles'][number];

/** The notebook's assistant, its turn ending as `turn` says: when the page's tools were offered and withdrawn, and its
 *  last bubble. */
function setup(turn: (asking: ReturnType<typeof useNotebookAsk>) => Bubble = () => ({ role: 'assistant' })) {
  const state = reactive({ busy: false, thread: { bubbles: [] as Bubble[] } });
  const targets: string[] = [];
  const assistant: NotebookAssistant = {
    state,
    ask: vi.fn(async () => {
      state.thread.bubbles.push(turn(asking));
    }),
    retry: vi.fn(async () => {
      targets.push('retried');
    }),
  };
  const asking = useNotebookAsk({ assistant, offer: (id) => targets.push(`offer ${id}`), withdraw: () => targets.push('withdraw') });
  return { asking, assistant, targets };
}

describe('useNotebookAsk', () => {
  it('a request answered with a block is no failure, and the block is the one asked while it runs', async () => {
    const { asking, targets } = setup((a) => {
      a.onBlock('b9');
      return { role: 'assistant', text: 'Added.' };
    });
    await asking.ask('Sales this month');
    expect([asking.lastError.value, asking.missed.value]).toEqual(['', '']);
    expect(targets).toEqual(['offer null', 'withdraw']);
  });

  it('a request the assistant answered in words alone is said as such, and «Retry» asks it again', async () => {
    const { asking, assistant } = setup(() => ({ role: 'assistant', text: 'You sold €471.30.' }));
    await asking.ask('How much did I sell this month?');
    expect([asking.missed.value, asking.lastError.value]).toEqual(['How much did I sell this month?', '']);
    await asking.retry();
    expect(assistant.ask).toHaveBeenNthCalledWith(2, 'How much did I sell this month?');
    expect(assistant.retry).not.toHaveBeenCalled();
  });

  it('what no data can answer, a stopped turn and a change the assistant could not make are no such failure', async () => {
    const cannot = setup((a) => {
      a.onCannot('The weather tomorrow');
      return { role: 'assistant', text: 'No data says it.' };
    });
    await cannot.asking.ask('The weather tomorrow');
    expect([cannot.asking.lastError.value, cannot.asking.cannot.value]).toEqual(['', 'The weather tomorrow']);
    const stopped = setup(() => ({ role: 'assistant', text: '', stopped: true }));
    await stopped.asking.ask('Sales');
    expect(stopped.asking.lastError.value).toBe('');
    const change = setup(() => ({ role: 'assistant', text: 'That block has no weeks to group by.' }));
    await change.asking.ask('By week', block('b1'));
    expect([change.asking.lastError.value, change.asking.missed.value]).toEqual(['', '']);
    expect(change.targets).toEqual(['offer b1', 'withdraw']);
  });

  it('a turn that failed keeps its own error, and «Retry» is the assistant’s, with the page’s tools for that block', async () => {
    const { asking, assistant, targets } = setup(() => ({ role: 'assistant', text: '', error: 'assistant.unavailable' }));
    await asking.ask('By week', block('b1'));
    expect(asking.lastError.value).toBe('assistant.unavailable');
    await asking.retry();
    expect(assistant.retry).toHaveBeenCalledTimes(1);
    expect(targets).toEqual(['offer b1', 'withdraw', 'offer b1', 'retried', 'withdraw']);
  });

  it('a failed turn retried that the assistant answers in words alone is said as such too', async () => {
    const { asking, assistant } = setup(() => ({ role: 'assistant', text: '', error: 'assistant.unavailable' }));
    await asking.ask('Sales this month');
    vi.mocked(assistant.retry).mockImplementation(async () => {
      assistant.state.thread.bubbles.push({ role: 'assistant', text: 'You sold €471.30.' });
    });
    await asking.retry();
    expect([asking.missed.value, asking.lastError.value]).toEqual(['Sales this month', '']);
  });
});
