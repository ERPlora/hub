// The rows of the sheet's table (INVOICE-F36): «+ Item» (at the territory's rate), «+ Section» and «+ Note» add one at
// the end; «⋮» moves a row up or down, duplicates it or removes it, with a notice that puts it back; a drag by its
// handle or the keyboard moves it. What the table paints is its rows with each section closed by its subtotal.
import { toast } from '@erplora/ui/shell';
import { computed, type Ref } from 'vue';

import { blankLine, type DraftLine } from '../components/lines';
import { droppedOrder, moved } from '../lib/sheetBlocks';
import { useKeyboardMove } from './useKeyboardMove';

type Say = (key: string, params?: Record<string, unknown>) => string;
export type RowAct = 'up' | 'down' | 'duplicate' | 'remove';
export type TableChild = { key: string; kind: 'row'; line: DraftLine; index: number } | { key: string; kind: 'subtotal'; section: number };

const nextUid = (lines: readonly DraftLine[]) => Math.max(0, ...lines.map((line) => line.uid)) + 1;

export function useSheetRows(lines: Ref<DraftLine[]>, options: { t: Say; defaultRate: () => string }) {
  const { t } = options;
  const indexOf = (uid: number) => lines.value.findIndex((line) => line.uid === uid);

  /** The rows as painted: each section closed by its subtotal before the next section or at the end. */
  const children = computed<TableChild[]>(() => {
    const out: TableChild[] = [];
    let section: number | null = null;
    const close = () => section !== null && out.push({ key: `subtotal-${section}`, kind: 'subtotal', section });
    lines.value.forEach((line, index) => {
      if (line.kind === 'section') {
        close();
        section = line.uid;
      }
      out.push({ key: `row-${line.uid}`, kind: 'row', line, index });
    });
    close();
    return out;
  });

  function nameOf(line: DraftLine, index: number): string {
    const text = line.description.trim();
    if (line.kind === 'section') return t('invoice.sheet.names.section', { name: text });
    if (line.kind === 'note') return text || t('invoice.sheet.names.note');
    return text || t('invoice.sheet.names.item', { number: index + 1 });
  }

  function add(kind: DraftLine['kind']): void {
    const uid = nextUid(lines.value);
    const line = kind === 'item' ? blankLine(uid, options.defaultRate()) : { uid, kind, description: '', quantity: '', price: '', taxRate: '' };
    lines.value = [...lines.value, line];
  }

  function remove(uid: number): void {
    const index = indexOf(uid);
    const line = lines.value[index];
    lines.value = lines.value.filter((kept) => kept.uid !== uid);
    toast({
      message: t('invoice.sheet.removed.row'),
      action: { label: t('invoice.sheet.removed.undo'), run: () => (lines.value = [...lines.value.slice(0, index), line, ...lines.value.slice(index)]) },
    });
  }

  function act(uid: number, what: RowAct): void {
    const index = indexOf(uid);
    if (index === -1) return;
    if (what === 'remove') return remove(uid);
    if (what === 'duplicate') {
      lines.value = [...lines.value.slice(0, index + 1), { ...lines.value[index], uid: nextUid(lines.value) }, ...lines.value.slice(index + 1)];
      return;
    }
    const to = index + (what === 'up' ? -1 : 1);
    if (to >= 0 && to < lines.value.length) lines.value = moved(lines.value, index, to);
  }

  /** A drag ended: `from` and `to` count what the table paints, subtotals included. */
  function drop(from: number, to: number): void {
    const keys = droppedOrder(children.value.map((child) => child.key), from, to, (key) => key.startsWith('row-'));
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
