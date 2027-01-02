// The texts of a sheet, the same on a quote's and on a manual invoice's: its free blocks around the mark of the table, its
// footnote, and the template chosen for it (empty: a saved document keeps its own). They come from a document or from a
// template (INVOICE-F39).
import { shallowRef } from 'vue';

import { blocksPayload, type SheetBlock, sheetBlocksOf } from '../lib/sheetBlocks';
import type { BlockIn, BlockOut } from '../../../../frontend/generated/operation-types/invoice';

export interface TextsPayload {
  template_id?: string;
  notes: string;
  blocks: BlockIn[];
}

export function useSheetTexts() {
  const templateId = shallowRef('');
  const notes = shallowRef('');
  const noteShown = shallowRef(false);
  const blocks = shallowRef<SheetBlock[]>(sheetBlocksOf([]));

  /** What a document says, or the template `chosen` for it. */
  function write(texts: { notes: string; blocks: readonly BlockOut[] } | null, chosen = ''): void {
    templateId.value = chosen;
    notes.value = texts?.notes ?? '';
    noteShown.value = notes.value !== '';
    blocks.value = sheetBlocksOf(texts?.blocks ?? []);
  }

  /** All of them, to tell that something changed. */
  const written = () => [templateId.value, noteShown.value && notes.value, blocks.value];

  const payload = (): TextsPayload => ({
    ...(templateId.value ? { template_id: templateId.value } : {}),
    notes: noteShown.value ? notes.value.trim() : '',
    blocks: blocksPayload(blocks.value),
  });

  return { templateId, notes, noteShown, blocks, write, written, payload };
}
