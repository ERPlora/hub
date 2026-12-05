import { reactive } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { block } from '../__tests__/fixtures';
import { NO_BLOCK, type NotebookAssistant, useNotebookAsk } from './useNotebookAsk';

type Bubble = NotebookAssistant['state']['thread']['bubbles'][number];

/** The shell's assistant, its turn ending as `turn` says: what the page tools heard meanwhile, and its last bubble. */
function setup(turn: (asking: ReturnType<typeof useNotebookAsk>) => Bubble = () => ({ role: 'assistant' })) {
  const state = reactive({ busy: false, thread: { bubbles: [] as Bubble[] } });
  const targets: (string | null)[] = [];
  const assistant: NotebookAssistant = {
    state,
    ask: vi.fn(async () => {
      state.thread.bubbles.push(turn(asking));
    }),
    retry: vi.fn(async () => {}),
  };
  const asking = useNotebookAsk({ assistant, setTarget: (id) => targets.push(id) });
  return { asking, assistant, targets };
}

describe('useNotebookAsk', () => {
  it('a request answered with a block is no failure, and the block is the one asked while it runs', async () => {
    const { asking, targets } = setup((a) => {
      a.onBlock('b9');
      return { role: 'assistant', text: 'Added.' };
    });
    await asking.ask('Sales this month');
    expect(asking.lastError.value).toBe('');
    expect(targets).toEqual([null, null]);
  });

  it('a request the assistant answered in words alone fails visibly, and «Retry» asks it again', async () => {
    const { asking, assistant } = setup(() => ({ role: 'assistant', text: 'You sold €471.30.' }));
    await asking.ask('How much did I sell this month?');
    expect(asking.lastError.value).toBe(NO_BLOCK);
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
    expect(change.asking.lastError.value).toBe('');
    expect(change.targets).toEqual(['b1', null]);
  });

  it('a turn that failed keeps its own error, and «Retry» is the assistant’s', async () => {
    const { asking, assistant } = setup(() => ({ role: 'assistant', text: '', error: 'assistant.unavailable' }));
    await asking.ask('Sales');
    expect(asking.lastError.value).toBe('assistant.unavailable');
    await asking.retry();
    expect(assistant.retry).toHaveBeenCalledTimes(1);
  });
});
