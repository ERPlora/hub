import { useLiveClient } from '@erplora/ui/sdk';
import { onMounted } from 'vue';

import type { NotebookState } from './notebookState';

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useNotebookReader(id: string, state: NotebookState) {
  const client = useLiveClient();

  async function calculate(blockId: string): Promise<void> {
    try {
      state.apply(await client.api.call('reports.block.recalculate', { id: blockId }));
    } catch (failure) {
      state.errors.value = { ...state.errors.value, [blockId]: reason(failure) };
    } finally {
      state.end(blockId);
    }
  }

  async function recalculate(blockId: string): Promise<void> {
    if (state.calculating(blockId)) return;
    state.begin(blockId);
    await calculate(blockId);
  }

  /** Every block shows its steps from the start, while they are calculated one after another. */
  async function recalculateAll(): Promise<void> {
    const ids = (state.report.value?.blocks ?? []).map((block) => block.id).filter((id) => !state.calculating(id));
    ids.forEach(state.begin);
    for (const id of ids) await calculate(id);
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
  return { open, recalculate, recalculateAll };
}
