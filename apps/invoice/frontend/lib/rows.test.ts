import { describe, expect, it } from 'vitest';

import type { InvoiceLineOut } from '../../../../frontend/generated/operation-types/invoice';
import { lineRows } from './rows';

const row = (position: number, kind: InvoiceLineOut['kind'], subtotal: number | null = null) => ({ position, kind, description: `${kind} ${position}`, subtotal });

describe('lineRows', () => {
  it('numbers only the items, one after the other', () => {
    const rows = lineRows([row(1, 'item'), row(2, 'note'), row(3, 'item')]);
    expect(rows.map((shown) => (shown.kind === 'item' ? shown.number : shown.kind))).toEqual([1, 'note', 2]);
  });

  it('closes each section’s group with its subtotal, before the next section and at the end', () => {
    const rows = lineRows([row(1, 'item'), row(2, 'section', 3000), row(3, 'item'), row(4, 'note'), row(5, 'section', 500), row(6, 'item')]);
    expect(rows.map((shown) => [shown.kind, shown.kind === 'subtotal' ? shown.amount : null])).toEqual([
      ['item', null],
      ['section', null],
      ['item', null],
      ['note', null],
      ['subtotal', 3000],
      ['section', null],
      ['item', null],
      ['subtotal', 500],
    ]);
  });

  it('says a section’s and a note’s text, and keeps each item’s line', () => {
    const item = row(2, 'item');
    const rows = lineRows([row(1, 'section', 0), item, row(3, 'note')]);
    expect(rows[0]).toMatchObject({ kind: 'section', text: 'section 1' });
    expect(rows[1]).toMatchObject({ kind: 'item', number: 1, line: item });
    expect(rows[2]).toMatchObject({ kind: 'note', text: 'note 3' });
    expect(rows[3]).toMatchObject({ kind: 'subtotal', amount: 0 });
  });

  it('gives every row its own key', () => {
    const rows = lineRows([row(1, 'section', 100), row(2, 'item'), row(3, 'section', 0)]);
    expect(new Set(rows.map((shown) => shown.key)).size).toBe(rows.length);
  });

  it('a table of items alone stays as it is', () => {
    expect(lineRows([row(1, 'item'), row(2, 'item')]).map((shown) => shown.kind)).toEqual(['item', 'item']);
    expect(lineRows([])).toEqual([]);
  });
});
