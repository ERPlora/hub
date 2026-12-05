import { useLiveClient } from '@erplora/ui/sdk';

import type { BlockOut, ChartView, ReportOut, ReportPeriodIn } from '../operations';
import { addCopy, moveBlock, removeBlock } from '../lib/blocks';
import type { NotebookState } from './notebookState';

export function useNotebookCommands(id: string, state: NotebookState) {
  const client = useLiveClient();
  const update = (blocks: BlockOut[]): void => {
    if (state.report.value) state.report.value = { ...state.report.value, blocks };
  };

  async function setChart(block: BlockOut, chart: ChartView): Promise<void> {
    state.apply(await client.api.call('reports.block.set_chart', { id: block.id, chart }));
  }

  async function duplicate(block: BlockOut): Promise<void> {
    const copy = await client.api.call('reports.block.duplicate', { id: block.id });
    if (state.report.value) update(addCopy(state.report.value.blocks, copy));
  }

  async function move(block: BlockOut, position: number): Promise<void> {
    await client.api.call('reports.block.move', { id: block.id, position });
    if (state.report.value) update(moveBlock(state.report.value.blocks, block.id, position));
  }

  async function remove(blockId: string): Promise<void> {
    await client.api.call('reports.block.delete', { id: blockId });
    if (state.report.value) update(removeBlock(state.report.value.blocks, blockId));
  }

  async function save(title: string): Promise<void> {
    state.report.value = await client.api.call('reports.report.save', { id, title });
  }

  async function changePeriod(choice: Omit<ReportPeriodIn, 'id'>, recalculate: () => Promise<void>): Promise<void> {
    const report: ReportOut = await client.api.call('reports.report.set_period', { id, ...choice });
    state.report.value = report;
    await recalculate();
  }

  return { setChart, duplicate, move, delete: remove, save, changePeriod };
}
