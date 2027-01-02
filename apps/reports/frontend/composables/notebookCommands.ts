import { useLiveClient } from '@erplora/ui/sdk';

import { useAttempted } from '../../../../base/frontend/lib/attempted';
import { addToBoard } from '../../../../base/frontend/lib/home-board';
import { useT } from '../../../../base/frontend/lib/translate';
import type { BlockOut, ReportOut, ReportPeriodIn } from '../../../../frontend/generated/operation-types/reports';
import { addCopy, keepResult, keepResults, moveBlock, removeBlock } from '../lib/blocks';
import type { NotebookState } from './notebookState';

/** Copies a block; a copy whose answer is lost says that it could not be confirmed, and asking again makes no other. */
function useBlockCopy(): (block: BlockOut) => Promise<BlockOut> {
  const t = useT();
  const copying = useAttempted('reports.block.duplicate', 'block-copy', () => t('reports.block.duplicateUnknown'));
  return (block) => copying.run({ id: block.id }, block.id);
}

export function useNotebookCommands(id: string, state: NotebookState) {
  const client = useLiveClient();
  const copyOf = useBlockCopy();
  const update = (blocks: BlockOut[]): void => {
    if (state.report.value) state.report.value = { ...state.report.value, blocks };
  };

  async function setChart(block: BlockOut, chart: BlockOut['chart']): Promise<void> {
    state.apply(await client.api.call('reports.block.set_chart', { id: block.id, chart }));
  }

  /** On the Home of every device; on this one's board at once, the others offer it among the panels to add. */
  async function setPinned(block: BlockOut, pinned: boolean): Promise<void> {
    state.apply(await client.api.call(pinned ? 'reports.block.pin' : 'reports.block.unpin', { id: block.id }));
    if (!pinned) return;
    await addToBoard(`reports.block.${block.id}`, async () => (await client.api.call('base.widget.list', {})).widgets);
  }

  async function duplicate(block: BlockOut): Promise<void> {
    const copy = await copyOf(block);
    if (state.report.value) update(addCopy(state.report.value.blocks, keepResult(copy, block)));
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
    const saved = await client.api.call('reports.report.save', { id, title });
    state.report.value = { ...saved, blocks: keepResults(saved.blocks, state.report.value?.blocks ?? []) };
  }

  /** A block whose own calculation failed, asked again from its request and its data: its code is written anew. */
  async function again(block: BlockOut): Promise<void> {
    if (state.calculating(block.id)) return;
    state.begin(block.id);
    const sources = block.sources.map(({ key, params }) => ({ key, params }));
    try {
      const asked = { report_id: id, block_id: block.id, request: block.request, sources, again: true };
      state.apply(await client.api.call('reports.block.run', asked));
    } catch (failure) {
      state.errors.value = { ...state.errors.value, [block.id]: failure instanceof Error ? failure.message : String(failure) };
    } finally {
      state.end(block.id);
    }
  }

  async function changePeriod(choice: Omit<ReportPeriodIn, 'id'>, recalculate: () => Promise<void>): Promise<void> {
    const report: ReportOut = await client.api.call('reports.report.set_period', { id, ...choice });
    state.report.value = report;
    await recalculate();
  }

  return { setChart, setPinned, duplicate, move, delete: remove, save, again, changePeriod };
}
