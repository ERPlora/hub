// The free blocks of the sheet around its table (INVOICE-F36): «+» inserts a titled text, the payment terms (titled and
// filled with the business's payment details), the footnote (always under the totals) or an annex where it stands;
// «⋮» moves a block up or down (the table counts as one place, so a block goes above the table or under the totals),
// duplicates it or removes it with a notice that puts it back; a drag by its handle or the keyboard moves it. What is
// painted above the table and under the totals is split in two groups, the footnote among the second at its place.
import { toast } from '@erplora/ui/shell';
import { computed, type Ref } from 'vue';

import {
  droppedOrder,
  duplicateBlock,
  footNoteAt,
  type FreeSheetBlock,
  insertBlock,
  isFreeBlock,
  moveBlock,
  moved,
  newBlock,
  removeBlock,
  restoreBlock,
  type SheetBlock,
} from '../lib/sheetBlocks';
import type { InsertKind } from '../components/BlockInserter.vue';
import { useKeyboardMove } from './useKeyboardMove';

type Say = (key: string, params?: Record<string, unknown>) => string;
export type BlockAct = 'up' | 'down' | 'duplicate' | 'remove';
export type BlockGroup = 'before' | 'after';
export type BlockChild = { key: string; kind: 'block'; block: FreeSheetBlock; index: number } | { key: 'footnote'; kind: 'footnote'; index: number };

interface SheetState {
  blocks: Ref<SheetBlock[]>;
  noteShown: Ref<boolean>;
  notes: Ref<string>;
}

export function useSheetBlocks(state: SheetState, options: { t: Say; payment: () => string }) {
  const { blocks } = state;
  const { t } = options;
  const mark = computed(() => blocks.value.findIndex((block) => block.kind === 'lines'));
  const count = computed(() => blocks.value.length);
  const indexOf = (uid: number) => blocks.value.findIndex((block) => block.uid === uid);
  const blockChild = (block: SheetBlock, index: number): BlockChild[] => (isFreeBlock(block) ? [{ key: `block-${block.uid}`, kind: 'block', block, index }] : []);

  const before = computed(() => blocks.value.slice(0, mark.value).flatMap(blockChild));
  const after = computed<BlockChild[]>(() => {
    const note = footNoteAt(blocks.value);
    return blocks.value.flatMap((block, index) => [
      ...(state.noteShown.value && index === note ? [{ key: 'footnote' as const, kind: 'footnote' as const, index }] : []),
      ...(index > mark.value ? blockChild(block, index) : []),
    ]).concat(state.noteShown.value && note === blocks.value.length ? [{ key: 'footnote', kind: 'footnote', index: note }] : []);
  });

  function nameOf(block: FreeSheetBlock): string {
    return block.title.trim() || block.body.trim().split('\n')[0] || t('invoice.sheet.names.untitled');
  }

  function insert(at: number, kind: InsertKind): void {
    if (kind === 'footnote') {
      state.noteShown.value = true;
      return;
    }
    const block =
      kind === 'payment' ? newBlock(blocks.value, 'text', t('invoice.sheet.blocks.paymentTitle'), options.payment()) : newBlock(blocks.value, kind);
    blocks.value = insertBlock(blocks.value, at, block);
  }

  function act(uid: number, what: BlockAct): void {
    if (what === 'duplicate') blocks.value = duplicateBlock(blocks.value, uid);
    else if (what === 'up' || what === 'down') blocks.value = moveBlock(blocks.value, uid, what === 'up' ? -1 : 1);
    else {
      const removed = removeBlock(blocks.value, uid);
      if (!removed) return;
      blocks.value = removed.list;
      toast({
        message: t('invoice.sheet.removed.block'),
        action: { label: t('invoice.sheet.removed.undo'), run: () => (blocks.value = restoreBlock(blocks.value, removed.index, removed.block)) },
      });
    }
  }

  /** What was typed into a block. */
  function update(block: FreeSheetBlock): void {
    blocks.value = blocks.value.map((kept) => (kept.uid === block.uid ? block : kept));
  }

  function removeFootnote(): void {
    const kept = state.notes.value;
    state.noteShown.value = false;
    toast({
      message: t('invoice.sheet.removed.footnote'),
      action: { label: t('invoice.sheet.removed.undo'), run: () => ((state.notes.value = kept), (state.noteShown.value = true)) },
    });
  }

  /** A drag ended in `group`: `from` and `to` count what that group paints, the footnote included. */
  function drop(group: BlockGroup, from: number, to: number): void {
    const children = group === 'before' ? before.value : after.value;
    const keys = droppedOrder(children.map((child) => child.key), from, to, (key) => key.startsWith('block-'));
    const byKey = new Map(blocks.value.map((block) => [`block-${block.uid}`, block]));
    const ordered = keys.map((key) => byKey.get(key) as SheetBlock);
    const table = blocks.value[mark.value];
    blocks.value =
      group === 'before' ? [...ordered, ...blocks.value.slice(mark.value)] : [...blocks.value.slice(0, mark.value), table, ...ordered];
  }

  const keyboard = useKeyboardMove<number>({
    position: indexOf,
    size: () => blocks.value.length,
    moveTo: (uid, index) => (blocks.value = moved(blocks.value, indexOf(uid), index)),
    name: (uid) => nameOf(blocks.value[indexOf(uid)] as FreeSheetBlock),
    say: t,
  });

  return { before, after, mark, count, nameOf, insert, act, update, removeFootnote, drop, keyboard };
}
