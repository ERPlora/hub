import { describe, expect, it } from 'vitest';

import { say } from '../__tests__/sheet';
import type { DraftLine } from '../components/lines';
import { refusedOnSheet, rowsProblems } from './sheetProblems';
import type { SheetBlock } from './sheetBlocks';

const item = (uid: number, fields: Partial<DraftLine> = {}): DraftLine => ({ uid, kind: 'item', description: 'Course', quantity: '1', price: '10', taxRate: '21', ...fields });
const MARK: SheetBlock = { uid: 1, kind: 'lines' };

describe('rowsProblems', () => {
  it('says nothing of a table with its items complete', () => {
    expect(rowsProblems({ lines: [item(1)], blocks: [MARK] }, say, 'es')).toEqual({});
  });

  it('says each row still to complete under itself, by its kind', () => {
    const lines: DraftLine[] = [
      item(1, { price: '' }),
      item(2, { quantity: '0' }),
      { uid: 3, kind: 'section', description: ' ', quantity: '', price: '', taxRate: '' },
      { uid: 4, kind: 'note', description: '', quantity: '', price: '', taxRate: '' },
      item(5),
    ];
    expect(rowsProblems({ lines, blocks: [MARK] }, say, 'es')).toEqual({
      'row-1': 'invoice.sheet.problems.item',
      'row-2': 'invoice.sheet.problems.item',
      'row-3': 'invoice.sheet.problems.section',
      'row-4': 'invoice.sheet.problems.note',
    });
  });

  it('says under its row the two readings of a quantity that has two, and nothing of one with its thousands and decimals', () => {
    const says = (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key);
    const lines = [item(1, { quantity: ' 2.500 ' }), item(2, { quantity: '1.250,5' }), item(3, { quantity: '1,2345' })];
    expect(rowsProblems({ lines, blocks: [MARK] }, says, 'es')).toEqual({
      'row-1': 'invoice.sheet.problems.quantityTwoWays {"typed":"2.500","grouped":"2500","decimal":"2,5"}',
      'row-3': 'invoice.sheet.problems.item',
    });
  });

  it('leaves out a blank item, as a new sheet starts with: alone, the table has no item', () => {
    const blank = item(1, { description: '', price: '' });
    expect(rowsProblems({ lines: [blank, item(2)], blocks: [MARK] }, say, 'es')).toEqual({});
    expect(rowsProblems({ lines: [blank], blocks: [MARK] }, say, 'es')).toEqual({ lines: 'invoice.sheet.problems.noItem' });
  });

  it('says a free block without text under itself, and a table without any item under the table', () => {
    const blocks: SheetBlock[] = [MARK, { uid: 2, kind: 'text', title: 'Scope', body: '' }];
    const lines: DraftLine[] = [{ uid: 1, kind: 'note', description: 'Thanks', quantity: '', price: '', taxRate: '' }];
    expect(rowsProblems({ lines, blocks }, say, 'es')).toEqual({ 'block-2': 'invoice.sheet.problems.block', lines: 'invoice.sheet.problems.noItem' });
  });
});

describe('refusedOnSheet', () => {
  const sheet = { lines: [{ uid: 7 }, { uid: 9 }], blocks: [{ uid: 1 }, { uid: 3 }] };
  const CHECK = 'Check the highlighted details.';

  it('puts a refused row or block under it by its place in the body, and any other field under its own name', () => {
    const fields = { 'lines.1.tax_rate': 'Enter a number.', 'blocks.1.body': 'Too long.', customer_tax_id: 'Not valid.' };
    expect(refusedOnSheet({ message: CHECK, fields }, 'Not saved.', sheet)).toEqual([
      CHECK,
      { 'row-9': 'Enter a number.', 'block-3': 'Too long.', customer_tax_id: 'Not valid.' },
    ]);
  });

  it.each(['lines', 'blocks'])('says a refusal of all the %s together above the sheet, and keeps it under their own name (hub#4300)', (list) => {
    expect(refusedOnSheet({ message: CHECK, fields: { [list]: 'At most 100 fit.' } }, 'Not saved.', sheet)).toEqual(['At most 100 fit.', { [list]: 'At most 100 fit.' }]);
  });

  it('says the screen’s own sentence when the server said nothing', () => {
    expect(refusedOnSheet(null, 'Not saved.', sheet)).toEqual(['Not saved.', {}]);
  });
});
