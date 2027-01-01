import { useLiveClient } from '@erplora/ui/sdk';
import { onMounted } from 'vue';

import type { NotebookState } from './notebookState';

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useNotebookReader(id: string, state: NotebookState) {
  const client = useLiveClient();
  /** The Hub reads the report's period as each calculation starts: one asked before a change is of the period left behind. */
  let periodChanges = 0;

  async function calculate(blockId: string): Promise<void> {
    const asked = periodChanges;
    try {
      const answer = await client.api.call('reports.block.recalculate', { id: blockId });
      if (asked === periodChanges) state.apply(answer);
    } catch (failure) {
      if (asked === periodChanges) state.errors.value = { ...state.errors.value, [blockId]: reason(failure) };
    }
    if (asked === periodChanges) state.end(blockId);
    else await calculate(blockId);
  }

  async function recalculate(blockId: string): Promise<void> {
    if (state.calculating(blockId)) return;
    state.begin(blockId);
    await calculate(blockId);
  }

  /** Every block but `skip` shows its steps from the start, while they are calculated one after another. */
  async function recalculateAll(skip?: string): Promise<void> {
    const blocks = (state.report.value?.blocks ?? []).filter((block) => block.id !== skip);
    const ids = blocks.map((block) => block.id).filter((id) => !state.calculating(id));
    ids.forEach(state.begin);
    for (const id of ids) await calculate(id);
  }

  /** The blocks still waiting their turn already read the new period; the one being calculated is calculated again.
   * `skip`, a block already calculated with it, is not. */
  function periodChanged(skip?: string): Promise<void> {
    periodChanges += 1;
    return recalculateAll(skip);
  }

  async function open(): Promise<void> {
    state.status.value = 'loading';
    state.loadError.value = '';
    try {
      state.report.value = await client.api.call('reports.report.detail', { id });
      state.status.value = 'ready';
      await recalculateAll();
    } catch (failure) {
      state.status.value = 'error';
      state.loadError.value = reason(failure);
    }
  }

  onMounted(open);
  return { open, recalculate, recalculateAll, periodChanged };
}
