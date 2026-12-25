import { describe, expect, it } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import type { DraftLine } from '../components/lines';
import type { FreeSheetBlock, SheetBlock } from '../lib/sheetBlocks';
import { useSheetStop } from './useSheetStop';

const BLANK: DraftLine = { uid: 1, kind: 'item', description: '', quantity: '1', price: '', taxRate: '21' };
const ITEM: DraftLine = { uid: 2, kind: 'item', description: 'Analysis', quantity: '1', price: '45', taxRate: '21' };
const NOTE: DraftLine = { uid: 3, kind: 'note', description: '', quantity: '', price: '', taxRate: '' };
const BLOCK: FreeSheetBlock = { uid: 7, kind: 'text', title: 'Scope', body: '' };

/** A sheet with a customer's name, its rows and its blocks, and the stop of its last try. */
function setup(lines: DraftLine[] = [BLANK]) {
  const sheet = { name: shallowRef(''), lines: shallowRef(lines), blocks: shallowRef<SheetBlock[]>([BLOCK]) };
  const stop = effectScope().run(() =>
    useSheetStop({
      lines: () => sheet.lines.value,
      blocks: () => sheet.blocks.value,
      fields: { customer_name: () => sheet.name.value },
      everything: () => [sheet.name.value, sheet.lines.value, sheet.blocks.value],
    }),
  )!;
  return { sheet, stop };
}

describe('useSheetStop: what stopped a sheet’s last try, until it has done its job (hub#3322)', () => {
  it('says each reason where it is written and the notice above, until something changes', () => {
    const { stop } = setup();
    stop.stop('Some parts are not complete yet.', { customer_name: 'Enter the customer.', lines: 'Add an item.' });
    expect(stop.problems.value).toEqual({ customer_name: 'Enter the customer.', lines: 'Add an item.' });
    expect(stop.failure.value).toEqual({ message: 'Some parts are not complete yet.', retry: false });
  });

  it('a field’s reason goes once what is written under it changes, and the notice with it; the others stay', async () => {
    const { sheet, stop } = setup();
    stop.stop('Some parts are not complete yet.', { customer_name: 'Enter the customer.', lines: 'Add an item.' });
    sheet.name.value = 'Foster Food';
    await nextTick();
    expect(stop.problems.value).toEqual({ lines: 'Add an item.' });
    expect(stop.failure.value).toBeNull();
  });

  it('the notice goes once anything changes, also what no reason is about; the reasons it points at stay', async () => {
    const { sheet, stop } = setup();
    stop.stop('Not complete.', { customer_name: 'Enter the customer.' });
    sheet.lines.value = [{ ...BLANK, quantity: '2' }];
    await nextTick();
    expect(stop.failure.value).toBeNull();
    expect(stop.problems.value).toEqual({ customer_name: 'Enter the customer.' });
  });

  it('the table’s reason goes once an item is written, in the blank row or in a new one; a blank row added or a note leaves it', async () => {
    const { sheet, stop } = setup();
    stop.stop('Not complete.', { lines: 'Add an item.' });
    sheet.lines.value = [BLANK, { ...BLANK, uid: 4 }, { ...NOTE, description: 'Delivered on Monday' }];
    await nextTick();
    expect(stop.problems.value).toEqual({ lines: 'Add an item.' });
    sheet.lines.value = [{ ...BLANK, description: 'Analysis' }];
    await nextTick();
    expect(stop.problems.value).toEqual({});
  });

  it('the reason of a table with too many rows goes once any of them is removed, also a note', async () => {
    const { sheet, stop } = setup([ITEM, { ...NOTE, description: 'Delivered on Monday' }]);
    stop.stop('At most 1 row fits.', { lines: 'At most 1 row fits.' });
    sheet.name.value = 'Foster Food';
    await nextTick();
    expect(stop.problems.value).toEqual({ lines: 'At most 1 row fits.' });
    sheet.lines.value = [ITEM];
    await nextTick();
    expect(stop.problems.value).toEqual({});
  });

  it('a row’s reason and a block’s go once that row or that block changes, not when another does', async () => {
    const { sheet, stop } = setup([ITEM, NOTE]);
    stop.stop('Not complete.', { 'row-3': 'Write the note.', 'block-7': 'Write the block.' });
    sheet.lines.value = [{ ...ITEM, price: '50' }, NOTE];
    await nextTick();
    expect(stop.problems.value).toEqual({ 'row-3': 'Write the note.', 'block-7': 'Write the block.' });
    sheet.lines.value = [{ ...ITEM, price: '50' }, { ...NOTE, description: 'Delivered on Monday' }];
    sheet.blocks.value = [{ ...BLOCK, body: 'All of it' }];
    await nextTick();
    expect(stop.problems.value).toEqual({});
  });

  it('a notice of no field is said until anything on the sheet changes or it is cleared', async () => {
    const { sheet, stop } = setup();
    stop.stop('The server could not take it.', {}, true);
    expect(stop.failure.value).toEqual({ message: 'The server could not take it.', retry: true });
    sheet.name.value = 'Foster Food';
    await nextTick();
    expect(stop.failure.value).toBeNull();
    stop.stop('The server could not take it.', {}, true);
    expect(stop.failure.value).toEqual({ message: 'The server could not take it.', retry: true });
    stop.clear();
    expect(stop.failure.value).toBeNull();
    expect(stop.problems.value).toEqual({});
  });

  it('the next try says again a reason that was corrected and is wrong again', async () => {
    const { sheet, stop } = setup();
    stop.stop('Not complete.', { customer_name: 'Enter the customer.' });
    sheet.name.value = 'Foster Food';
    await nextTick();
    sheet.name.value = '';
    stop.stop('Not complete.', { customer_name: 'Enter the customer.' });
    expect(stop.problems.value).toEqual({ customer_name: 'Enter the customer.' });
    expect(stop.failure.value?.message).toBe('Not complete.');
  });
});
