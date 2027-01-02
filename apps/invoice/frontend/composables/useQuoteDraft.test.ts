import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { GENERIC, genericAt } from '../__tests__/category-rates';
import { business, mountComposable } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { RENOVATIONS, RENOVATIONS_SENT } from '../__tests__/template';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import { type QuoteDraft, useQuoteDraft } from './useQuoteDraft';

const DEFAULTS = 'invoice.quote.line_defaults';
const RATES = 'invoice.quote.category_rates';
const CARD = { customer_id: 'c9', customer_name: 'Foster Food SL', display_name: 'Foster Food', customer_tax_id: 'B12345678', customer_address: 'C/ Cerrajeros 19, 28830 San Fernando, Spain', customer_country: 'ES' };

const SECTIONED: QuoteOut = {
  ...QUOTE,
  customer_contact: 'Coral Verde',
  notes: '',
  blocks: [{ kind: 'text', title: 'Object', body: 'Move the shop' }, { kind: 'lines', title: '', body: '' }],
  lines: [
    { position: 1, kind: 'section', description: 'Migration', quantity: '0.000', unit_price: '0.00', tax_rate: '0.00', base_amount: 0, tax_amount: 0, total_amount: 0, subtotal: 80000, invoiced_quantity: '0.000', invoice_tax_rate: null, tax_category_key: '', product_id: null, service_id: null },
    QUOTE.lines[0],
  ],
};

async function setup() {
  let captured!: QuoteDraft;
  const m = await mountComposable(() => {
    captured = useQuoteDraft();
  });
  await m.live();
  await m.result('base.business.get', business());
  await m.result(DEFAULTS, { tax_rate: '21.00' });
  return { ...m, draft: () => captured };
}

describe('useQuoteDraft', () => {
  it('starts a new sheet with one blank item at the territory’s rate, the table alone and nothing to lose', async () => {
    const s = await setup();
    s.draft().load(null);
    const d = s.draft();
    expect(d.lines.lines.value).toEqual([{ uid: 1, kind: 'item', description: '', quantity: '1', price: '', taxRate: '21' }]);
    expect(d.blocks.value.map((block) => block.kind)).toEqual(['lines']);
    expect([d.customerName.value, d.contact.value, d.date.value, d.notes.value, d.noteShown.value]).toEqual(['', '', '', '', false]);
    expect(d.dirty.value).toBe(false);
  });

  it('holds nothing to lose when the territory’s rate arrives after a blank sheet opened', async () => {
    let captured!: QuoteDraft;
    const m = await mountComposable(() => {
      captured = useQuoteDraft();
    });
    await m.live();
    await m.result('base.business.get', business());
    captured.load(null);
    await m.result(DEFAULTS, { tax_rate: '21.00' });
    expect(captured.lines.lines.value[0].taxRate).toBe('21');
    expect(captured.dirty.value).toBe(false);
  });

  it('opens a quote whose VAT changed with the rate it will be saved with, says so and holds nothing written', async () => {
    const s = await setup();
    const catalog = { ...QUOTE.lines[0], tax_category_key: GENERIC, product_id: 'p1' };
    s.draft().load({ ...QUOTE, lines: [catalog, { ...QUOTE.lines[0], position: 2 }], total_amount: 2 * 96800 });
    await s.reopen();
    await s.result(RATES, genericAt('22.00'));
    expect(s.draft().lines.lines.value.map((line) => line.taxRate)).toEqual(['22', '21']);
    expect([s.draft().taxChanged.value, s.draft().dirty.value]).toEqual([true, false]);
    s.draft().load({ ...QUOTE, lines: [{ ...catalog, tax_rate: '22.00' }], total_amount: 97600 });
    expect(s.draft().taxChanged.value).toBe(false);
    s.draft().load(null);
    expect(s.draft().taxChanged.value).toBe(false);
  });

  it('asks for the rates of the quote’s date, and again when another day is chosen', async () => {
    const s = await setup();
    s.draft().load({ ...QUOTE, lines: [{ ...QUOTE.lines[0], tax_category_key: GENERIC }] });
    await nextTick();
    expect(s.params(RATES)).toEqual([{ categories: [GENERIC], date: '2026-11-20' }]);
    s.draft().date.value = '2026-12-10';
    await nextTick();
    expect(s.params(RATES)).toEqual([{ categories: [GENERIC], date: '2026-12-10' }]);
  });

  it('opens a quote as it is: its customer, contact, rows, blocks and footnote', async () => {
    const s = await setup();
    s.draft().load({ ...SECTIONED, notes: 'Thanks' });
    const d = s.draft();
    expect(d.card.value?.customer_id).toBe('c1');
    expect([d.customerName.value, d.contact.value, d.date.value, d.validUntil.value]).toEqual(['Reformas Lema SL', 'Coral Verde', '2026-11-20', '2026-12-20']);
    expect(d.lines.lines.value.map((line) => [line.kind, line.description])).toEqual([
      ['section', 'Migration'],
      ['item', 'Hours of work'],
    ]);
    expect(d.blocks.value.map((block) => block.kind)).toEqual(['text', 'lines']);
    expect([d.notes.value, d.noteShown.value]).toEqual(['Thanks', true]);
    expect(d.dirty.value).toBe(false);
  });

  it('holds unsaved changes once anything differs from what it opened with', async () => {
    const s = await setup();
    s.draft().load(SECTIONED);
    s.draft().contact.value = 'Ana';
    expect(s.draft().dirty.value).toBe(true);
    s.draft().contact.value = 'Coral Verde';
    expect(s.draft().dirty.value).toBe(false);
    s.draft().blocks.value = s.draft().blocks.value.slice(1);
    expect(s.draft().dirty.value).toBe(true);
    s.draft().load(SECTIONED);
    expect(s.draft().dirty.value).toBe(false);
  });

  it('gives a new quote as the command takes it: the card, the name, the contact, the rows, the blocks and the footnote', async () => {
    const s = await setup();
    const d = s.draft();
    d.load(null);
    d.pick(CARD);
    d.contact.value = ' Coral Verde ';
    d.lines.lines.value = [
      { uid: 1, kind: 'section', description: ' Migration ', quantity: '', price: '', taxRate: '' },
      { uid: 2, kind: 'item', description: 'Analysis', quantity: '4', price: '45', taxRate: '21' },
    ];
    d.notes.value = 'Thanks';
    d.noteShown.value = true;
    expect(d.payload(false)).toEqual({
      customer_id: 'c9',
      customer_name: 'Foster Food SL',
      customer_contact: 'Coral Verde',
      notes: 'Thanks',
      blocks: [],
      lines: [
        { kind: 'section', description: 'Migration' },
        { description: 'Analysis', quantity: '4', unit_price: 4500, tax_rate: '21' },
      ],
    });
  });

  it('sends a change with its card, an empty one too, which unlinks it, its dates and no footnote once taken away', async () => {
    const s = await setup();
    const d = s.draft();
    d.load({ ...SECTIONED, notes: 'Thanks' });
    d.pick(null);
    d.noteShown.value = false;
    expect(d.payload(true)).toMatchObject({
      customer_id: '',
      customer_name: 'Reformas Lema SL',
      date: '2026-11-20',
      valid_until: '2026-12-20',
      notes: '',
      blocks: [
        { kind: 'text', title: 'Object', body: 'Move the shop' },
        { kind: 'lines' },
      ],
    });
  });

  it('sends a change whose validity was cleared as an empty one, which the quote takes as 30 days after its date', async () => {
    const s = await setup();
    const d = s.draft();
    d.load(SECTIONED);
    d.validUntil.value = '';
    expect(d.dirty.value).toBe(true);
    expect(d.payload(true)).toMatchObject({ date: '2026-11-20', valid_until: '' });
  });

  it('keeps on each item the product or the service it was taken from and its tax category, and sends them back', async () => {
    const s = await setup();
    const d = s.draft();
    d.load({
      ...QUOTE,
      lines: [
        { ...QUOTE.lines[0], service_id: 's1', tax_category_key: 'service.generic' },
        { ...QUOTE.lines[0], position: 2, description: 'Shampoo', product_id: 'p1', tax_category_key: 'product.generic' },
      ],
    });
    expect(d.dirty.value).toBe(false);
    expect(d.payload(true)?.lines).toEqual([
      { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21', tax_category_key: 'service.generic', service_id: 's1' },
      { description: 'Shampoo', quantity: '20', unit_price: 4000, tax_rate: '21', tax_category_key: 'product.generic', product_id: 'p1' },
    ]);
  });

  it('names what cannot be sent, each under its row or its block', async () => {
    const s = await setup();
    const d = s.draft();
    d.load(null);
    d.lines.lines.value = [
      { uid: 1, kind: 'section', description: ' ', quantity: '', price: '', taxRate: '' },
      { uid: 2, kind: 'note', description: '', quantity: '', price: '', taxRate: '' },
    ];
    d.blocks.value = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'annex', title: 'Annex', body: '' }];
    expect(d.problems()).toEqual({
      customer_name: 'Enter the customer’s name or choose their card.',
      'row-1': 'Write the title of the section.',
      'row-2': 'Write the text of the note.',
      'block-2': 'Write the text of the block.',
      lines: 'Add at least one item.',
    });
    d.customerName.value = 'Foster Food';
    d.lines.lines.value = [{ uid: 3, kind: 'item', description: 'Analysis', quantity: '', price: '45', taxRate: '21' }];
    d.blocks.value = [{ uid: 1, kind: 'lines' }];
    expect(d.problems()).toEqual({ 'row-3': 'Write its description, quantity, price and rate.' });
  });
});

describe('useQuoteDraft: its template', () => {
  it('starts with the texts of a template and sends which one, with nothing to lose yet', async () => {
    const s = await setup();
    const d = s.draft();
    d.load(null);
    d.start(RENOVATIONS);
    expect(d.blocks.value.map((block) => block.kind)).toEqual(['text', 'lines']);
    expect([d.notes.value, d.noteShown.value, d.dirty.value]).toEqual(['Thank you', true, false]);
    d.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Work', quantity: '1', price: '40', taxRate: '21' }];
    expect(d.payload(false)).toMatchObject({ template_id: 't1', notes: 'Thank you', blocks: RENOVATIONS_SENT });
  });

  it('starts blank again without one, and then names none', async () => {
    const s = await setup();
    const d = s.draft();
    d.load(null);
    d.start(RENOVATIONS);
    d.start(null);
    expect([d.blocks.value.map((block) => block.kind), d.notes.value, d.noteShown.value]).toEqual([['lines'], '', false]);
    d.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Work', quantity: '1', price: '40', taxRate: '21' }];
    expect(d.payload(false)).toMatchObject({ notes: '', blocks: [] });
    expect(d.payload(false)).not.toHaveProperty('template_id');
  });

  it('a saved quote names a template only when another is chosen, which is something to save', async () => {
    const s = await setup();
    const d = s.draft();
    d.load({ ...QUOTE, template: { id: 't1', name: 'Renovations' } });
    expect(d.payload(true)).not.toHaveProperty('template_id');
    d.templateId.value = 't2';
    expect([d.dirty.value, d.payload(true)?.template_id]).toEqual([true, 't2']);
    d.load({ ...QUOTE, template: { id: 't2', name: 'Weddings' } });
    expect([d.dirty.value, d.templateId.value]).toEqual([false, '']);
  });
});

describe('useQuoteDraft: the customer the assistant proposes', () => {
  it('takes the customer the assistant proposed: their card with its name, or only a name, and the person it is for', async () => {
    const s = await setup();
    s.draft().load({ ...SECTIONED, customer_id: 'c1' });
    const d = s.draft();
    d.takeCustomer({ card: CARD, name: 'Foster Food, S.L.', attention: 'Rita Mar' });
    expect([d.card.value, d.customerName.value, d.contact.value]).toEqual([CARD, 'Foster Food SL', 'Rita Mar']);
    d.takeCustomer({ card: null, name: 'Bodas Mar SL', attention: '' });
    expect([d.card.value, d.customerName.value, d.contact.value]).toEqual([null, 'Bodas Mar SL', 'Rita Mar']);
    expect(d.payload(true)).toMatchObject({ customer_id: '', customer_name: 'Bodas Mar SL', customer_contact: 'Rita Mar' });
    expect(d.dirty.value).toBe(true);
  });
});
