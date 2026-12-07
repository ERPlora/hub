import { toast } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { say as t } from '../__tests__/sheet';
import type { DraftLine } from '../components/lines';
import type { RowEdit } from '../lib/sheetProposalChanges';
import type { WaitingRows } from './useSheetProposals';
import { useSheetRows } from './useSheetRows';

const row = (uid: number, kind: DraftLine['kind'] = 'item', description = `Row ${uid}`): DraftLine => ({ uid, kind, description, quantity: kind === 'item' ? '1' : '', price: kind === 'item' ? '10' : '', taxRate: kind === 'item' ? '21' : '' });

function setup(start: DraftLine[] = [row(1, 'section', 'Migration'), row(2), row(3, 'note', 'Ask for access')], waiting: WaitingRows[] = [], edits: RowEdit[] = []) {
  const lines = ref<DraftLine[]>(start);
  const rows = useSheetRows(lines, { t, defaultRate: () => '21', waiting: () => waiting, edits: () => edits });
  const uids = () => lines.value.map((line) => line.uid);
  return { lines, rows, uids };
}

describe('useSheetRows', () => {
  it('adds an item at the territory’s rate, a section and a note at the end of the table', () => {
    const s = setup();
    s.rows.add('item');
    s.rows.add('section');
    s.rows.add('note');
    expect(s.lines.value.slice(3)).toEqual([
      { uid: 4, kind: 'item', description: '', quantity: '1', price: '', taxRate: '21' },
      { uid: 5, kind: 'section', description: '', quantity: '', price: '', taxRate: '' },
      { uid: 6, kind: 'note', description: '', quantity: '', price: '', taxRate: '' },
    ]);
  });

  it('adds an item already made, as the catalog gives it, at the end of the table', () => {
    const s = setup();
    const made = { kind: 'item' as const, description: 'Shampoo', quantity: '1', price: '10', taxRate: '21', productId: 'p1', taxCategoryKey: 'product.generic' };
    s.rows.add(made);
    expect(s.lines.value[3]).toEqual({ ...made, uid: 4 });
  });

  it('moves a row up and down from its menu, and never past an end', () => {
    const s = setup();
    s.rows.act(3, 'up');
    expect(s.uids()).toEqual([1, 3, 2]);
    s.rows.act(1, 'up');
    expect(s.uids()).toEqual([1, 3, 2]);
    s.rows.act(1, 'down');
    expect(s.uids()).toEqual([3, 1, 2]);
  });

  it('duplicates a row right under it', () => {
    const s = setup();
    s.rows.act(2, 'duplicate');
    expect(s.uids()).toEqual([1, 2, 4, 3]);
    expect(s.lines.value[2]).toEqual({ ...row(2), uid: 4 });
  });

  it('removes a row with a notice that puts it back where it was', () => {
    const s = setup();
    s.rows.act(2, 'remove');
    expect(s.uids()).toEqual([1, 3]);
    const notice = vi.mocked(toast).mock.calls[0][0];
    expect(notice.message).toBe('invoice.sheet.removed.row');
    expect(notice.action?.label).toBe('invoice.sheet.removed.undo');
    notice.action?.run();
    expect(s.uids()).toEqual([1, 2, 3]);
  });

  it('takes the order of a drop, with the subtotals painted among the rows left out', () => {
    const s = setup([row(1, 'section'), row(2), row(5, 'section'), row(6)]);
    expect(s.rows.children.value.map((child) => child.key)).toEqual(['row-1', 'row-2', 'subtotal-1', 'row-5', 'row-6', 'subtotal-5']);
    s.rows.drop(4, 1);
    expect(s.uids()).toEqual([1, 6, 2, 5]);
  });

  it('paints the rows the assistant proposes at their place, in the section above them, and a drop leaves them out', () => {
    const waits = (id: number, at: number, first: DraftLine): WaitingRows => ({ id, kind: 'rows', section: null, lines: [first], at, bases: new Map() });
    const s = setup([row(1, 'section'), row(2), row(5, 'section'), row(6)], [waits(1, 2, row(1)), waits(2, 4, row(1, 'section')), waits(3, 4, row(1))]);
    expect(s.rows.children.value.map((child) => child.key)).toEqual(['row-1', 'row-2', 'proposal-1', 'subtotal-1', 'row-5', 'row-6', 'subtotal-5', 'proposal-2', 'proposal-3']);
    s.rows.drop(5, 1);
    expect(s.uids()).toEqual([1, 6, 2, 5]);
  });

  /** A sheet whose changes over its rows are made from the rows as its ref gives them. */
  function edited(start: DraftLine[], make: (rows: readonly DraftLine[]) => RowEdit[]) {
    const edits: RowEdit[] = [];
    const s = setup(start, [], edits);
    edits.push(...make(s.lines.value));
    return s;
  }

  it('paints a change over a row of the sheet in its place, and a drop keeps the row it changes', () => {
    const start = [row(1, 'section', 'Migration'), row(2), row(3, 'note', 'Ask for access')];
    const wallsNow = { ...start[1], quantity: '3' };
    const s = edited(start, ([, walls, access]) => [
      { id: 4, kind: 'edit', was: walls, now: wallsNow },
      { id: 5, kind: 'edit', was: access, now: null },
    ]);
    expect(s.rows.children.value.map((child) => [child.key, child.kind])).toEqual([
      ['row-1', 'row'],
      ['edit-4', 'edit'],
      ['edit-5', 'edit'],
      ['subtotal-1', 'subtotal'],
    ]);
    expect(s.rows.children.value[1]).toMatchObject({ edit: { now: wallsNow } });
    s.rows.drop(2, 0);
    expect(s.uids()).toEqual([3, 1, 2]);
  });

  it('a change over a section’s title keeps the section open, as the sheet still has it', () => {
    const s = edited([row(1, 'section', 'Migration'), row(2), row(3, 'section', 'Upkeep')], ([, , upkeep]) => [{ id: 4, kind: 'edit', was: upkeep, now: null }]);
    expect(s.rows.children.value.map((child) => child.key)).toEqual(['row-1', 'row-2', 'subtotal-1', 'edit-4', 'subtotal-3']);
  });

  it('moves a row with the keyboard and names it after what it says', () => {
    const s = setup();
    s.rows.keyboard.onKeydown(2, new KeyboardEvent('keydown', { key: ' ' }));
    expect(s.rows.keyboard.announcement.value).toBe('invoice.sheet.move.lifted {"name":"Row 2"}');
    s.rows.keyboard.onKeydown(2, new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(s.uids()).toEqual([2, 1, 3]);
    expect(s.rows.nameOf(row(9, 'item', ' '), 1)).toBe('invoice.sheet.names.item {"number":2}');
    expect(s.rows.nameOf(row(9, 'section', ' '), 0)).toBe('invoice.sheet.names.section {"name":""}');
  });
});
