// The free blocks of the sheet around its table (INVOICE-F36): «+» inserts a titled text, the payment terms (titled and
// filled with the business's payment details; not on an invoice, whose payment is its own), the footnote (always under
// the totals) or an annex where it stands; «⋮» moves a block up or down (the table counts as one place, so a block goes
// above the table or under the totals), duplicates it or removes it with a notice that puts it back; a drag by its
// handle or the keyboard moves it. What is painted above the table and under the totals is split in two groups, the
// footnote among the second at its place.
import { toast } from '@erplora/ui/shell';
import { computed, type Ref } from 'vue';

import type { InsertKind } from '../components/BlockInserter.vue';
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

const markOf = (list: readonly SheetBlock[]) => list.findIndex((block) => block.kind === 'lines');
const blockChild = (block: SheetBlock, index: number): BlockChild[] => (isFreeBlock(block) ? [{ key: `block-${block.uid}`, kind: 'block', block, index }] : []);

/** What a group paints: the free blocks above the table, or those under the totals with the footnote at its place. */
export function groupChildren(list: readonly SheetBlock[], group: BlockGroup, footnote: boolean): BlockChild[] {
  const mark = markOf(list);
  if (group === 'before') return list.slice(0, mark).flatMap(blockChild);
  const note = footNoteAt(list);
  const out = list.flatMap((block, index) => [
    ...(footnote && index === note ? [{ key: 'footnote' as const, kind: 'footnote' as const, index }] : []),
    ...(index > mark ? blockChild(block, index) : []),
  ]);
  return footnote && note === list.length ? [...out, { key: 'footnote', kind: 'footnote', index: note }] : out;
}

/** The list after a drag ended in `group`: `from` and `to` count what that group paints, the footnote included. */
function dropped(list: readonly SheetBlock[], group: BlockGroup, drop: { from: number; to: number; footnote: boolean }): SheetBlock[] {
  const children = groupChildren(list, group, drop.footnote);
  const keys = droppedOrder(children.map((child) => child.key), drop, (key) => key.startsWith('block-'));
  const byKey = new Map(list.map((block) => [`block-${block.uid}`, block]));
  const ordered = keys.map((key) => byKey.get(key) as SheetBlock);
  const mark = markOf(list);
  return group === 'before' ? [...ordered, ...list.slice(mark)] : [...list.slice(0, mark + 1), ...ordered];
}

export function useSheetBlocks(state: SheetState, options: { t: Say; payment?: () => string }) {
  const { blocks } = state;
  const { t } = options;
  const indexOf = (uid: number) => blocks.value.findIndex((block) => block.uid === uid);
  const mark = computed(() => markOf(blocks.value));
  const count = computed(() => blocks.value.length);
  const before = computed(() => groupChildren(blocks.value, 'before', state.noteShown.value));
  const after = computed(() => groupChildren(blocks.value, 'after', state.noteShown.value));
  const nameOf = (block: FreeSheetBlock) => block.title.trim() || block.body.trim().split('\n')[0] || t('invoice.sheet.names.untitled');

  function insert(at: number, kind: InsertKind): void {
    if (kind === 'footnote') {
      state.noteShown.value = true;
      return;
    }
    const block = kind === 'payment' ? { kind: 'text' as const, title: t('invoice.sheet.blocks.paymentTitle'), body: options.payment?.() ?? '' } : { kind };
    blocks.value = insertBlock(blocks.value, at, newBlock(blocks.value, block));
  }

  function remove(uid: number): void {
    const removed = removeBlock(blocks.value, uid);
    if (!removed) return;
    blocks.value = removed.list;
    const run = () => (blocks.value = restoreBlock(blocks.value, removed.index, removed.block));
    toast({ message: t('invoice.sheet.removed.block'), action: { label: t('invoice.sheet.removed.undo'), run } });
  }

  function act(uid: number, what: BlockAct): void {
    if (what === 'remove') remove(uid);
    else if (what === 'duplicate') blocks.value = duplicateBlock(blocks.value, uid);
    else blocks.value = moveBlock(blocks.value, uid, what === 'up' ? -1 : 1);
  }

  /** What was typed into a block. */
  const update = (block: FreeSheetBlock) => (blocks.value = blocks.value.map((kept) => (kept.uid === block.uid ? block : kept)));

  function removeFootnote(): void {
    const kept = state.notes.value;
    state.noteShown.value = false;
    const run = () => ((state.notes.value = kept), (state.noteShown.value = true));
    toast({ message: t('invoice.sheet.removed.footnote'), action: { label: t('invoice.sheet.removed.undo'), run } });
  }

  const drop = (group: BlockGroup, from: number, to: number) => (blocks.value = dropped(blocks.value, group, { from, to, footnote: state.noteShown.value }));

  const keyboard = useKeyboardMove<number>({
    position: indexOf,
    size: () => blocks.value.length,
    moveTo: (uid, index) => (blocks.value = moved(blocks.value, indexOf(uid), index)),
    name: (uid) => nameOf(blocks.value[indexOf(uid)] as FreeSheetBlock),
    say: t,
  });

  /** «+» offers the payment terms. */
  const offersPayment = !!options.payment;

  return { before, after, mark, count, offersPayment, nameOf, insert, act, update, removeFootnote, drop, keyboard };
}
