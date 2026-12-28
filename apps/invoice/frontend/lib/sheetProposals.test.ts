import { describe, expect, it } from 'vitest';

import { EUR, PAINTING } from '../__tests__/proposals';
import type { DraftLine } from '../components/lines';
import { readQuantity } from './quantity';
import { typedPrice } from './quote';
import { blockAt, readProposal, rowsAt, sectionOf, withBlock, withRows, type ProposalSheet } from './sheetProposals';
import type { SheetBlock } from './sheetBlocks';

const YEN = { currency: 'JPY', decimals: 0 };
const ROWS: DraftLine[] = [
  ...PAINTING,
  { uid: 5, kind: 'section', description: 'Upkeep', quantity: '', price: '', taxRate: '' },
  { uid: 6, kind: 'item', description: 'Visit', quantity: '1', price: '30', taxRate: '21' },
];
const SHEET: ProposalSheet = { lines: ROWS, money: EUR, locale: 'es', defaultRate: '21' };

const rowsOf = (args: Record<string, unknown>, sheet: Partial<ProposalSheet> = {}) => readProposal(args, { ...SHEET, ...sheet }).rows;

describe('readProposal: the rows', () => {
  it('reads an item as the sheet types it: one unit at the general rate when not said, the price in the business’s money', () => {
    expect(rowsOf({ rows: [{ description: ' Paint ', price: 45 }] })).toEqual({
      section: null,
      lines: [{ uid: 1, kind: 'item', description: 'Paint', quantity: '1', price: '45,00', taxRate: '21' }],
    });
  });

  it('writes decimals with the mark of the page’s language, and takes the numbers written as text', () => {
    const [item] = rowsOf({ rows: [{ kind: 'item', description: 'Hours', quantity: '1.5', price: 45.5, tax_rate: '10' }] })!.lines;
    expect([item.quantity, item.price, item.taxRate]).toEqual(['1,5', '45,50', '10']);
    const [english] = rowsOf({ rows: [{ description: 'Hours', quantity: 2.25, price: '12.50', tax_rate: 5.5 }] }, { locale: 'en' })!.lines;
    expect([english.quantity, english.price, english.taxRate]).toEqual(['2.25', '12.50', '5.5']);
  });

  it('writes a quantity of three decimals so that the sheet reads the same figure back, in each language', () => {
    for (const locale of ['es', 'en']) {
      const [item] = rowsOf({ rows: [{ description: 'Saffron', quantity: 1.125, price: 8 }] }, { locale })!.lines;
      expect(item.quantity).toBe(locale === 'es' ? '1,125' : '1.125');
      expect(readQuantity(item.quantity, locale)).toEqual({ ok: true, thousandths: 1125 });
    }
    expect(() => rowsOf({ rows: [{ description: 'Saffron', quantity: 1.1255, price: 8 }] })).toThrow('Row 1: the quantity «1.1255»');
  });

  it('reads a section and a note by their text alone', () => {
    expect(rowsOf({ rows: [{ kind: 'section', description: 'Upkeep 2027' }, { kind: 'note', description: 'Ask for the keys', price: 9 }] })!.lines).toEqual([
      { uid: 1, kind: 'section', description: 'Upkeep 2027', quantity: '', price: '', taxRate: '' },
      { uid: 2, kind: 'note', description: 'Ask for the keys', quantity: '', price: '', taxRate: '' },
    ]);
  });

  it('reads a price the person wrote with its thousands grouped, and a number always with its decimals (hub#4234)', () => {
    const priced = (price: unknown) => rowsOf({ rows: [{ description: 'Paint', price }] })!.lines[0].price;
    expect(['1.234,50', '1,234.50', '1.250,00 €', 1234.5, '1234.5'].map(priced)).toEqual([typedPrice(123450, SHEET.locale, SHEET.money!), typedPrice(123450, SHEET.locale, SHEET.money!), typedPrice(125000, SHEET.locale, SHEET.money!), typedPrice(123450, SHEET.locale, SHEET.money!), typedPrice(123450, SHEET.locale, SHEET.money!)]);
  });

  it('puts them at the end of the section named, whatever its capitals', () => {
    expect(rowsOf({ section: ' painting ', rows: [{ description: 'Ceiling', price: 80 }] })!.section).toBe(1);
  });

  it.each([
    [{ rows: [{ description: 'Paint', price: 'cheap' }] }, 'Row 1: the price «cheap» is not an amount in EUR with up to 2 decimals'],
    [{ rows: [{ description: 'Paint', price: 45.555 }] }, 'Row 1: the price «45.555» is not an amount in EUR with up to 2 decimals'],
    [{ rows: [{ description: 'Paint', price: '45.555' }] }, 'Row 1: the price «45.555» is not an amount in EUR with up to 2 decimals'],
    [{ rows: [{ description: 'Paint', price: '1.250 €' }] }, 'Row 1: the price «1.250 €» is not an amount in EUR with up to 2 decimals'],
    [{ rows: [{ description: 'Paint', price: -5 }] }, 'Row 1: the price «-5» is not an amount'],
    [{ rows: [{ description: 'Paint' }] }, 'Row 1 has no price'],
    [{ rows: [{ description: 'Paint', price: 5, quantity: 0 }] }, 'Row 1: the quantity «0» is not a number above zero'],
    [{ rows: [{ description: 'Paint', price: 5, tax_rate: 'reduced' }] }, 'Row 1: the tax rate «reduced» is not a percentage'],
    [{ rows: [{ description: 'Paint', price: 5 }, { description: '  ' }] }, 'Row 2 has no description'],
    [{ rows: [{ kind: 'discount', description: 'Paint' }] }, 'Row 1: «discount» is not item, section or note'],
    [{ rows: ['Paint'] }, 'Row 1 is not an object'],
    [{ rows: 'Paint' }, 'rows is not a list'],
    [{ section: 'Garden', rows: [{ description: 'Paint', price: 5 }] }, 'There is no section «Garden» on the sheet; its sections: «Painting», «Upkeep»'],
    [{}, 'Nothing to propose'],
  ])('refuses %j, saying why in English for the model to ask', (args, why) => {
    expect(() => readProposal(args, SHEET)).toThrowError(why);
  });

  it('asks for the rate when the business’s general rate is not known', () => {
    expect(() => rowsOf({ rows: [{ description: 'Paint', price: 5 }] }, { defaultRate: '' })).toThrowError('Row 1 has no tax rate');
    expect(rowsOf({ rows: [{ description: 'Paint', price: 5, tax_rate: 0 }] }, { defaultRate: '' })!.lines[0].taxRate).toBe('0');
  });

  it('reads a price in yen without decimals, and none of an item until the money is known', () => {
    expect(rowsOf({ rows: [{ description: 'Paint', price: 1200 }] }, { money: YEN })!.lines[0].price).toBe('1200');
    expect(() => rowsOf({ rows: [{ description: 'Paint', price: 12.5 }] }, { money: YEN })).toThrowError('in JPY with up to 0 decimals');
    expect(() => rowsOf({ rows: [{ description: 'Paint', price: 5 }] }, { money: undefined })).toThrowError('currency is not known yet');
    expect(rowsOf({ rows: [{ kind: 'note', description: 'Keys' }] }, { money: undefined })!.lines).toHaveLength(1);
  });

  it('names no section when the sheet has none', () => {
    expect(() => rowsOf({ section: 'Garden', rows: [{ kind: 'note', description: 'Keys' }] }, { lines: [] })).toThrowError('There is no section «Garden» on the sheet; it has none');
  });
});

describe('readProposal: the blocks', () => {
  const PAYMENT = { title: 'Payment terms', body: 'Bank transfer\nIBAN ES12' };
  const blocksOf = (blocks: unknown, sheet: Partial<ProposalSheet> = {}) => readProposal({ blocks }, { ...SHEET, ...sheet }).blocks;

  it('places a text under the totals unless asked above the table, and an annex always at the end', () => {
    expect(blocksOf([{ title: ' Terms ', body: ' Half now ' }, { kind: 'text', body: 'Hello', place: 'before' }, { kind: 'annex', title: 'Plan', body: 'Rooms', place: 'before' }])).toEqual([
      { place: 'after', block: { uid: 0, kind: 'text', title: 'Terms', body: 'Half now' } },
      { place: 'before', block: { uid: 0, kind: 'text', title: '', body: 'Hello' } },
      { place: 'end', block: { uid: 0, kind: 'annex', title: 'Plan', body: 'Rooms' } },
    ]);
  });

  it('fills the payment terms with the business’s payment details, as «+» does, unless their text is said', () => {
    expect(blocksOf([{ kind: 'payment' }], { payment: PAYMENT })).toEqual([{ place: 'after', block: { uid: 0, kind: 'text', ...PAYMENT } }]);
    expect(blocksOf([{ kind: 'payment', body: 'Cash on delivery' }], { payment: PAYMENT })[0].block.body).toBe('Cash on delivery');
  });

  it.each([
    [[{ title: 'Terms' }], {}, 'Block 1 has no text'],
    [[{ kind: 'payment' }], { payment: { title: 'Payment terms', body: '' } }, 'Block 1 has no text: the business has no payment details'],
    [[{ kind: 'payment' }], {}, 'An invoice says how it is paid in its head'],
    [[{ kind: 'poem', body: 'x' }], {}, 'Block 1: «poem» is not text, payment or annex'],
    [[{ body: 'x', place: 'middle' }], {}, 'Block 1: «middle» is not before or after'],
    [{ body: 'x' }, {}, 'blocks is not a list'],
  ])('refuses %j, saying why', (blocks, sheet, why) => {
    expect(() => blocksOf(blocks, sheet)).toThrowError(why);
  });
});

describe('readProposal: the customer', () => {
  const QUOTE_SHEET = { ...SHEET, takesCustomer: true };
  const customerOf = (customer: unknown, sheet: ProposalSheet = QUOTE_SHEET) => readProposal({ customer }, sheet).customer;

  it('reads who the document is for, alone or beside rows and blocks', () => {
    expect(customerOf({ name: ' Bodas Mar SL ', tax_id: ' B-12345678 ', address: 'Calle Mayor 1, Vigo', attention: ' Marta Ríos ' })).toEqual({
      name: 'Bodas Mar SL',
      taxId: 'B-12345678',
      address: 'Calle Mayor 1, Vigo',
      attention: 'Marta Ríos',
    });
    expect(customerOf({ name: 'Bodas Mar SL' })).toEqual({ name: 'Bodas Mar SL', taxId: '', address: '', attention: '' });
    const read = readProposal({ customer: { name: 'Bodas Mar SL' }, rows: [{ description: 'Paint', price: 45 }], blocks: [{ body: 'Thanks' }] }, QUOTE_SHEET);
    expect([read.customer?.name, read.rows?.lines.length, read.blocks.length]).toEqual(['Bodas Mar SL', 1, 1]);
  });

  it('proposes no customer when none is given', () => {
    expect(readProposal({ rows: [{ description: 'Paint', price: 45 }] }, QUOTE_SHEET).customer).toBeNull();
  });

  it.each([
    [{ tax_id: 'B12345678' }, QUOTE_SHEET, 'The customer has no name: ask the person'],
    ['Bodas Mar', QUOTE_SHEET, 'customer is not an object'],
    [{ name: 'Bodas Mar' }, SHEET, 'only a quote’s customer can be proposed'],
  ])('refuses %j, saying why', (customer, sheet, why) => {
    expect(() => customerOf(customer, sheet)).toThrowError(why);
  });
});

describe('where a proposal goes', () => {
  it('rows go at the end of their section, or of the table', () => {
    expect([rowsAt(ROWS, 1), rowsAt(ROWS, 5), rowsAt(ROWS, null), rowsAt(ROWS, 99)]).toEqual([2, 4, 4, 4]);
  });

  it('a place in the table belongs to the section above it', () => {
    expect([sectionOf(ROWS, 2)?.uid, sectionOf(ROWS, 4)?.uid, sectionOf(ROWS, 0), sectionOf([], 0)]).toEqual([1, 5, null, null]);
  });

  it('accepted, the rows take their place with uids of their own', () => {
    const rows = { section: 1, lines: [{ uid: 1, kind: 'item' as const, description: 'Ceiling', quantity: '1', price: '80', taxRate: '21' }] };
    const after = withRows(ROWS, rows);
    expect(after.map((line) => [line.uid, line.description])).toEqual([
      [1, 'Painting'],
      [2, 'Walls'],
      [7, 'Ceiling'],
      [5, 'Upkeep'],
      [6, 'Visit'],
    ]);
  });

  const LIST: SheetBlock[] = [
    { uid: 1, kind: 'text', title: 'Object', body: 'Paint' },
    { uid: 2, kind: 'lines' },
    { uid: 3, kind: 'text', title: 'Terms', body: 'Half' },
    { uid: 4, kind: 'annex', title: 'Plan', body: 'Rooms' },
  ];

  it('a block goes right above the table, right under the totals or at the end', () => {
    expect([blockAt(LIST, 'before'), blockAt(LIST, 'after'), blockAt(LIST, 'end')]).toEqual([1, 2, 4]);
  });

  it('accepted, a block takes its place with a uid of its own', () => {
    const after = withBlock(LIST, { place: 'after', block: { uid: 0, kind: 'text', title: 'Thanks', body: 'For all' } });
    expect(after.map((block) => block.uid)).toEqual([1, 2, 5, 3, 4]);
    expect(after[2]).toEqual({ uid: 5, kind: 'text', title: 'Thanks', body: 'For all' });
  });
});
