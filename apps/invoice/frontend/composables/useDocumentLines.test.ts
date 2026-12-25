// The lines of a document form, shared by «New manual invoice» (INVOICE-F03) and the quote form (INVOICE-F28, F29): a
// new line starts at the territory's general rate and follows it while untouched; the lines are ready once each has
// what a command needs and the business has said its money; a price that is not an amount names its line and sends
// nothing; and the territory that cannot be read is said.
import { describe, expect, it } from 'vitest';

import { business, errorFrame, flush, mountComposable } from '../__tests__/mount-invoice';
import { blankLine } from '../components/lines';
import { plain } from '../lib/format';
import { INVOICE_SHEET } from '../lib/sheetReads';
import { type DocumentLines, useDocumentLines } from './useDocumentLines';

const DEFAULTS = 'invoice.invoice.line_defaults';

async function setup() {
  let captured!: DocumentLines;
  const m = await mountComposable(() => {
    captured = useDocumentLines(INVOICE_SHEET);
  });
  const call = await m.live();
  return { ...m, call, draft: () => captured };
}

const typed = (description: string, price: string, taxRate = '21') => ({ uid: 1, kind: 'item' as const, description, quantity: '1', price, taxRate });

describe('useDocumentLines', () => {
  it('starts one blank line at the territory’s general rate, and an untouched line follows it', async () => {
    const s = await setup();
    await s.result(DEFAULTS, { tax_rate: '21.00' });
    s.draft().reset();
    expect(s.draft().lines.value).toEqual([blankLine(1, '21')]);
    await s.result(DEFAULTS, { tax_rate: '7.00' }, {}, 2);
    expect(s.draft().lines.value[0].taxRate).toBe('7');
  });

  it('keeps a rate the person typed when the territory’s answer changes', async () => {
    const s = await setup();
    await s.result(DEFAULTS, { tax_rate: '21.00' });
    s.draft().reset([typed('Course', '100', '10')]);
    await s.result(DEFAULTS, { tax_rate: '7.00' }, {}, 2);
    expect(s.draft().lines.value[0].taxRate).toBe('10');
  });

  it('a section or a note keeps its blank rate when the territory’s answer comes', async () => {
    const s = await setup();
    const section = { uid: 2, kind: 'section' as const, description: 'Kitchen', quantity: '', price: '', taxRate: '' };
    s.draft().reset([section, { ...typed('Course', '100', ''), uid: 3 }]);
    await s.result(DEFAULTS, { tax_rate: '21.00' });
    expect(s.draft().lines.value.map((line) => line.taxRate)).toEqual(['', '21']);
  });

  it('a document opened on a new form gives each of its rows a uid of its own', async () => {
    const s = await setup();
    s.draft().reset([typed('Walls', '10'), typed('Doors', '10'), typed('Paint', '10')]);
    expect(s.draft().lines.value.map((line) => line.uid)).toEqual([1, 2, 3]);
  });

  it('starting again with a saved document keeps each row’s uid at its place, and each row past them gets one of its own', async () => {
    const s = await setup();
    const row = (uid: number, description: string) => ({ ...typed(description, '10'), uid });
    s.draft().reset([row(1, 'Walls'), row(2, 'Doors'), row(3, 'Paint')]);
    s.draft().lines.value = [row(3, 'Paint'), row(1, 'Walls')];
    s.draft().reset([row(1, 'Paint'), row(2, 'Walls'), row(3, 'Gloss'), row(4, 'Trim')]);
    expect(s.draft().lines.value.map((line) => [line.uid, line.description])).toEqual([[3, 'Paint'], [1, 'Walls'], [4, 'Gloss'], [5, 'Trim']]);
  });

  it('is ready only once the business has said its money and every line can be sent', async () => {
    const s = await setup();
    s.draft().reset([typed('Course', '100')]);
    expect(s.draft().ready.value).toBe(false);
    await s.result('base.business.get', business());
    expect(s.draft().ready.value).toBe(true);
    s.draft().reset([typed('', '100')]);
    expect(s.draft().ready.value).toBe(false);
  });

  it('gives the lines as a command takes them, the price in cents of the business’s money', async () => {
    const s = await setup();
    await s.result('base.business.get', business());
    s.draft().reset([typed('Course', '12,50')]);
    expect(s.draft().payload()).toEqual([{ description: 'Course', quantity: '1', unit_price: 1250, tax_rate: '21' }]);
    expect(s.draft().refused.value).toBeNull();
  });

  it('takes the blank items off the sheet before giving the lines, so what is sent is the sheet row for row', async () => {
    const s = await setup();
    await s.result('base.business.get', business());
    s.draft().reset([typed('', ''), { ...typed('Course', '12,50'), uid: 2 }, { ...typed('', ''), uid: 3 }, { ...typed('Paint', '12 euros'), uid: 4 }]);
    expect(s.draft().payload()).toBeNull();
    expect(s.draft().refused.value).toBe('Line 2, price: This is not an amount. Type a figure, for example 12.50.');
    expect(s.draft().lines.value.map((line) => line.uid)).toEqual([2, 4]);
  });

  it('names the line whose price is not an amount and gives nothing to send', async () => {
    const s = await setup();
    await s.result('base.business.get', business());
    s.draft().reset([typed('Course', '100'), { ...typed('Paint', '12 euros'), uid: 2 }]);
    expect(s.draft().payload()).toBeNull();
    expect(s.draft().refused.value).toBe('Line 2, price: This is not an amount. Type a figure, for example 12.50.');
    s.draft().reset();
    expect(s.draft().refused.value).toBeNull();
  });

  it('names the line whose price reads two ways or is negative, in the money field’s words (hub#4234)', async () => {
    const s = await setup();
    await s.result('base.business.get', business());
    s.draft().reset([typed('Course', '1.234,50'), { ...typed('Paint', '1.250'), uid: 2 }]);
    expect(s.draft().payload()).toBeNull();
    expect(plain(s.draft().refused.value!)).toBe(
      'Line 2, price: This amount can be read in two ways: “1.250” could be €1,250.00 or €1.25. Write the decimals so there is no doubt.',
    );
    s.draft().reset([typed('Course', '-5')]);
    expect(s.draft().payload()).toBeNull();
    expect(s.draft().refused.value).toBe('Line 1, price: This amount cannot be negative.');
    s.draft().reset([typed('Course', '1.234,50')]);
    expect(s.draft().payload()).toEqual([{ description: 'Course', quantity: '1', unit_price: 123450, tax_rate: '21' }]);
  });

  it('says when the territory cannot be read', async () => {
    const s = await setup();
    expect(s.draft().territoryUnknown.value).toBeNull();
    s.call.push(errorFrame(s.subId(DEFAULTS), 'invoice.boom'));
    await flush();
    expect(s.draft().territoryUnknown.value).toBe('Could not read the business’s tax territory: type the rate of each line.');
  });
});
