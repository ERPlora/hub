// The rows of the sheet's table (INVOICE-F36): «+ Item» (at the territory's rate), «+ Section» and «+ Note» add one at
// the end; «⋮» moves a row up or down, duplicates it or removes it, with a notice that puts it back; a drag by its
// handle or the keyboard moves it. What the table paints is its rows with each section closed by its subtotal, and the
// rows the assistant proposes waiting at their place (INVOICE-F40), a change over a row of the sheet in the place of
// the row it changes (INVOICE-F42).
import { toast } from '@erplora/ui/shell';
import { computed, type Ref } from 'vue';

import { blankLine, type DraftLine, type NewLine } from '../components/lines';
import { droppedOrder, moved } from '../lib/sheetBlocks';
import type { RowEdit } from '../lib/sheetProposalChanges';
import { useKeyboardMove } from './useKeyboardMove';
import type { WaitingRows } from './useSheetProposals';

type Say = (key: string, params?: Record<string, unknown>) => string;
export type RowAct = 'up' | 'down' | 'duplicate' | 'remove';
export type TableChild =
  | { key: string; kind: 'row'; line: DraftLine; index: number }
  | { key: string; kind: 'subtotal'; section: number }
  | { key: string; kind: 'proposal'; proposal: WaitingRows }
  | { key: string; kind: 'edit'; edit: RowEdit };

const nextUid = (lines: readonly DraftLine[]) => Math.max(0, ...lines.map((line) => line.uid)) + 1;

/** The rows as painted: each section closed by its subtotal before the next section or at the end, the rows
 *  `waiting` before the row at their place, inside the section above them unless they open their own, and each edit
 *  over a row in its place, the sheet being as it is until it is accepted. */
export function tableChildren(lines: readonly DraftLine[], waiting: readonly WaitingRows[] = [], edits: readonly RowEdit[] = []): TableChild[] {
  const out: TableChild[] = [];
  let section: number | null = null;
  const close = () => {
    if (section !== null) out.push({ key: `subtotal-${section}`, kind: 'subtotal', section });
    section = null;
  };
  const propose = (at: number) =>
    waiting
      .filter((proposal) => proposal.at === at)
      .forEach((proposal) => {
        if (proposal.lines[0]?.kind === 'section') close();
        out.push({ key: `proposal-${proposal.id}`, kind: 'proposal', proposal });
      });
  lines.forEach((line, index) => {
    propose(index);
    if (line.kind === 'section') {
      close();
      section = line.uid;
    }
    const edit = edits.find((change) => change.was === line);
    out.push(edit ? { key: `edit-${edit.id}`, kind: 'edit', edit } : { key: `row-${line.uid}`, kind: 'row', line, index });
  });
  propose(lines.length);
  close();
  return out;
}

/** The rows after `what` is done to the row at `index` (anything but removing it). */
function changed(lines: readonly DraftLine[], index: number, what: Exclude<RowAct, 'remove'>): DraftLine[] {
  if (what === 'duplicate') return [...lines.slice(0, index + 1), { ...lines[index], uid: nextUid(lines) }, ...lines.slice(index + 1)];
  const to = index + (what === 'up' ? -1 : 1);
  return to >= 0 && to < lines.length ? moved(lines, index, to) : [...lines];
}

export function rowName(line: DraftLine, index: number, t: Say): string {
  const text = line.description.trim();
  if (line.kind === 'section') return t('invoice.sheet.names.section', { name: text });
  if (line.kind === 'note') return text || t('invoice.sheet.names.note');
  return text || t('invoice.sheet.names.item', { number: index + 1 });
}

export function useSheetRows(lines: Ref<DraftLine[]>, options: { t: Say; defaultRate: () => string; waiting?: () => readonly WaitingRows[]; edits?: () => readonly RowEdit[] }) {
  const { t } = options;
  const indexOf = (uid: number) => lines.value.findIndex((line) => line.uid === uid);
  const children = computed(() => tableChildren(lines.value, options.waiting?.(), options.edits?.()));
  const nameOf = (line: DraftLine, index: number) => rowName(line, index, t);

  /** Adds a blank row of `what` at the end, or the item `what` already made. */
  function add(what: DraftLine['kind'] | NewLine): void {
    const uid = nextUid(lines.value);
    if (typeof what !== 'string') lines.value = [...lines.value, { ...what, uid }];
    else if (what === 'item') lines.value = [...lines.value, blankLine(uid, options.defaultRate())];
    else lines.value = [...lines.value, { uid, kind: what, description: '', quantity: '', price: '', taxRate: '' }];
  }

  function remove(index: number): void {
    const line = lines.value[index];
    lines.value = lines.value.filter((kept) => kept.uid !== line.uid);
    const run = () => (lines.value = [...lines.value.slice(0, index), line, ...lines.value.slice(index)]);
    toast({ message: t('invoice.sheet.removed.row'), action: { label: t('invoice.sheet.removed.undo'), run } });
  }

  function act(uid: number, what: RowAct): void {
    const index = indexOf(uid);
    if (index === -1) return;
    if (what === 'remove') remove(index);
    else lines.value = changed(lines.value, index, what);
  }

  /** A drag ended: `from` and `to` count what the table paints, subtotals included. */
  function drop(from: number, to: number): void {
    // An edit paints the row it changes, which moves with it.
    const keyOf = new Map(children.value.flatMap((child) => (child.kind === 'edit' ? [[child.key, `row-${child.edit.was.uid}`] as const] : [])));
    const keys = droppedOrder(children.value.map((child) => keyOf.get(child.key) ?? child.key), { from, to }, (key) => key.startsWith('row-'));
    const byKey = new Map(lines.value.map((line) => [`row-${line.uid}`, line]));
    lines.value = keys.map((key) => byKey.get(key) as DraftLine);
  }

  const keyboard = useKeyboardMove<number>({
    position: indexOf,
    size: () => lines.value.length,
    moveTo: (uid, index) => (lines.value = moved(lines.value, indexOf(uid), index)),
    name: (uid) => nameOf(lines.value[indexOf(uid)], indexOf(uid)),
    say: t,
  });

  return { children, nameOf, add, act, drop, keyboard };
}
