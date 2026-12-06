import { useLiveClient } from '@erplora/ui/sdk';
import { onMounted } from 'vue';

import type { NotebookState } from './notebookState';

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useNotebookReader(id: string, state: NotebookState) {
  const client = useLiveClient();

  async function recalculate(blockId: string): Promise<void> {
    if (state.calculating(blockId)) return;
    state.begin(blockId);
    try {
      state.apply(await client.api.call('reports.block.recalculate', { id: blockId }));
    } catch (failure) {
      state.errors.value = { ...state.errors.value, [blockId]: reason(failure) };
    } finally {
      state.end(blockId);
    }
  }

  async function recalculateAll(): Promise<void> {
    for (const block of state.report.value?.blocks ?? []) await recalculate(block.id);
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
