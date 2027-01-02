import { describe, expect, it } from 'vitest';

import { RECIPIENT } from '../__tests__/invoice-create';
import { business, mountComposable } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { RENOVATIONS, RENOVATIONS_SENT } from '../__tests__/template';
import { type InvoiceDraft, useInvoiceDraft } from './useInvoiceDraft';

async function setup() {
  let captured!: InvoiceDraft;
  const m = await mountComposable(() => {
    captured = useInvoiceDraft();
  });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  await m.result('invoice.issuer.get', { configured: true, payment_method: 'Bank transfer', payment_iban: 'ES91 2100 0418 4502 0005 1332' });
  const draft = captured;
  draft.terms.seriesCode.value = 'FACT';
  draft.terms.invoiceType.value = 'F1';
  return draft;
}

const ITEM = { uid: 1, kind: 'item' as const, description: 'Course', quantity: '1', price: '100', taxRate: '21' };

describe('useInvoiceDraft', () => {
  it('opens with one blank item at the territory’s rate, the table alone and nothing to lose', async () => {
    const d = await setup();
    expect(d.lines.lines.value).toEqual([{ ...ITEM, description: '', price: '' }]);
    expect(d.blocks.value.map((block) => block.kind)).toEqual(['lines']);
    expect(d.dirty.value).toBe(false);
  });

  it('an invoice (F1) needs its whole recipient; a ticket (F2) only its rows', async () => {
    const d = await setup();
    d.lines.lines.value = [ITEM];
    expect(Object.keys(d.problems())).toEqual(['customer_name', 'customer_tax_id', 'customer_address']);
    d.terms.invoiceType.value = 'F2';
    expect(d.problems()).toEqual({});
  });

  it('says the rows and the blocks still to complete', async () => {
    const d = await setup();
    d.terms.recipient.value = RECIPIENT;
    d.lines.lines.value = [{ ...ITEM, price: '' }];
    d.blocks.value = [...d.blocks.value, { uid: 9, kind: 'annex', title: 'Plan', body: '' }];
    expect(d.problems()).toEqual({ 'row-1': 'Write its description, quantity, price and rate.', 'block-9': 'Write the text of the block.' });
  });

  it('sends its terms, «Attention of», its footnote, its free blocks and its rows', async () => {
    const d = await setup();
    d.terms.recipient.value = RECIPIENT;
    d.contact.value = ' Ana Pérez ';
    d.noteShown.value = true;
    d.notes.value = ' Thanks ';
    d.blocks.value = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'text', title: 'Scope', body: 'Two days' }];
    d.lines.lines.value = [{ uid: 3, kind: 'section', description: 'Training', quantity: '', price: '', taxRate: '' }, ITEM];
    expect(d.payload()).toEqual({
      series_code: 'FACT',
      customer_name: 'Talleres Pérez SL',
      customer_tax_id: 'B12345674',
      customer_address: 'Calle Luna 3',
      customer_country: '',
      customer_id_type: '',
      customer_contact: 'Ana Pérez',
      notes: 'Thanks',
      blocks: [{ kind: 'lines' }, { kind: 'text', title: 'Scope', body: 'Two days' }],
      lines: [
        { kind: 'section', description: 'Training' },
        { description: 'Course', quantity: '1', unit_price: 10000, tax_rate: '21' },
      ],
    });
  });

  it('a hidden footnote sends no notes', async () => {
    const d = await setup();
    d.notes.value = 'Thanks';
    d.lines.lines.value = [ITEM];
    expect(d.payload()?.notes).toBe('');
  });

  it('loaded with an accepted quote, it opens with its customer, «Attention of», rows, blocks and footnote, and nothing to lose', async () => {
    const d = await setup();
    d.load({
      ...QUOTE,
      status: 'accepted',
      customer_contact: 'Luis Lema',
      blocks: [{ kind: 'text', title: 'Object', body: 'Kitchen' }, { kind: 'lines', title: '', body: '' }, { kind: 'annex', title: 'Plans', body: 'Floor 1' }],
    });
    expect(d.terms.recipient.value).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: '', address: '' });
    expect([d.contact.value, d.noteShown.value, d.notes.value]).toEqual(['Luis Lema', true, 'Materials not included']);
    expect(d.lines.lines.value).toEqual([{ uid: 1, kind: 'item', description: 'Hours of work', quantity: '20', price: '40.00', taxRate: '21', source: 1 }]);
    expect(d.blocks.value.map((block) => block.kind)).toEqual(['text', 'lines', 'annex']);
    expect(d.dirty.value).toBe(false);
    d.blocks.value = d.blocks.value.filter((block) => block.kind !== 'annex');
    expect(d.dirty.value).toBe(true);
  });

  it('the rows a quote brings keep the product or the service of its items and their tax category', async () => {
    const d = await setup();
    d.load({ ...QUOTE, status: 'accepted', lines: [{ ...QUOTE.lines[0], product_id: 'p1', tax_category_key: 'product.generic' }] });
    expect(d.lines.lines.value).toEqual([
      { uid: 1, kind: 'item', description: 'Hours of work', quantity: '20', price: '40.00', taxRate: '21', source: 1, productId: 'p1', taxCategoryKey: 'product.generic' },
    ]);
    expect(d.payload()?.lines).toEqual([
      { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21', tax_category_key: 'product.generic', product_id: 'p1', quote_position: 1 },
    ]);
  });

  it('a quote without footnote opens with it hidden', async () => {
    const d = await setup();
    d.load({ ...QUOTE, notes: '' });
    expect(d.noteShown.value).toBe(false);
  });

  it('tells what was written since it opened: a term, a row, «Attention of» or a block', async () => {
    const d = await setup();
    d.terms.dueDate.value = '2099-01-31';
    expect(d.dirty.value).toBe(true);
    d.terms.dueDate.value = '';
    expect(d.dirty.value).toBe(false);
    d.contact.value = 'Ana';
    expect(d.dirty.value).toBe(true);
  });
});

describe('useInvoiceDraft: its template', () => {
  it('starts with the texts of a template and sends which one, with nothing to lose yet', async () => {
    const d = await setup();
    d.start(RENOVATIONS);
    expect(d.blocks.value.map((block) => block.kind)).toEqual(['text', 'lines']);
    expect([d.notes.value, d.noteShown.value, d.dirty.value]).toEqual(['Thank you', true, false]);
    d.lines.lines.value = [ITEM];
    expect(d.payload()).toMatchObject({ template_id: 't1', notes: 'Thank you', blocks: RENOVATIONS_SENT });
    d.start(null);
    expect(d.payload()).toMatchObject({ notes: '', blocks: [] });
    expect(d.payload()).not.toHaveProperty('template_id');
  });

  it('another template chosen is something to lose', async () => {
    const d = await setup();
    d.start(RENOVATIONS);
    d.templateId.value = 't2';
    expect([d.dirty.value, d.blocks.value.map((block) => block.kind)]).toEqual([true, ['text', 'lines']]);
  });

  it('the invoice of a quote names none: it takes the quote’s', async () => {
    const d = await setup();
    d.start(RENOVATIONS);
    d.load({ ...QUOTE, template: { id: 't2', name: 'Weddings' } });
    d.lines.lines.value = [ITEM];
    expect([d.templateId.value, d.payload()?.template_id]).toEqual(['', undefined]);
  });
});
