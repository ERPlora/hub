import { describe, expect, it } from 'vitest';

import { ISSUE, RECIPIENT } from '../__tests__/invoice-create';
import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business, flush, mountComposable, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { RENOVATIONS, TEMPLATE_READ, templateList } from '../__tests__/template';
import { useInvoiceSheet } from './useInvoiceSheet';

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.add_quote'] });

async function setup(quoteId?: string, session = OWNER) {
  let sheet!: ReturnType<typeof useInvoiceSheet>;
  const m = await mountComposable(() => {
    sheet = useInvoiceSheet(() => quoteId);
  }, { session });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  sheet.draft.terms.invoiceType.value = 'F1';
  sheet.draft.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Course', quantity: '1', price: '100', taxRate: '21' }];
  return { ...m, sheet };
}

describe('useInvoiceSheet', () => {
  it('heads an invoice «Invoice» and a ticket «Simplified invoice»', async () => {
    const { sheet } = await setup();
    expect(sheet.heading.value).toBe('Invoice');
    sheet.draft.terms.invoiceType.value = 'F2';
    expect(sheet.heading.value).toBe('Simplified invoice');
  });

  it('adds up the rows as they are typed, and takes what is withheld from what is paid', async () => {
    const { sheet } = await setup();
    expect([sheet.figures.value.base, sheet.figures.value.total, sheet.withheld.value]).toEqual([10000, 12100, null]);
    sheet.draft.terms.withholding.value = 15;
    expect(sheet.withheld.value).toEqual({ label: 'IRPF withholding 15%', amount: -1500, payable: 10600 });
  });

  it('a ticket withholds nothing, whatever was chosen before', async () => {
    const { sheet } = await setup();
    sheet.draft.terms.withholding.value = 15;
    sheet.draft.terms.invoiceType.value = 'F2';
    expect(sheet.withheld.value).toBeNull();
  });

  it('a new invoice comes from no quote', async () => {
    const { sheet } = await setup();
    expect(sheet.source).toBeNull();
  });

  it('the invoice of a quote is written from it, and issuing it converts the quote', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...QUOTE, status: 'accepted' });
    await flush();
    expect(s.sheet.source?.quote.value?.id).toBe('q1');
    expect(s.sheet.draft.lines.lines.value.map((line) => line.description)).toEqual(['Hours of work']);
    s.sheet.draft.terms.recipient.value = RECIPIENT;
    s.answerBy({ '/api/invoice/quotes/convert': [200, { ...QUOTE, status: 'invoiced', invoices: [{ id: 'i9', number: 'FACT-2026-000009', can_open: true }] }] });
    await s.sheet.issue.run();
    await flush();
    expect(s.sent().map((sent) => sent.path)).toContain('/api/invoice/quotes/convert');
    expect(s.sent().map((sent) => sent.path)).not.toContain(ISSUE);
  });

  it('offers no payment terms among its blocks', async () => {
    const { sheet } = await setup();
    expect(sheet.sheet.offersPayment).toBe(false);
  });

  it('a new invoice starts with the texts, the logo and the colour of the template for new documents', async () => {
    const s = await setup(undefined, MAKER);
    expect(s.sheet.ready.value).toBe(false);
    s.answerBy({ [TEMPLATE_READ]: [200, RENOVATIONS] });
    await s.result('invoice.template.list', templateList());
    await flush();
    expect(s.sheet.ready.value).toBe(true);
    expect([s.sheet.draft.notes.value, s.sheet.draft.payload()?.template_id]).toEqual(['Thank you', 't1']);
    expect(s.sheet.templates.look.value.color).toBe('#aa3300');
  });

  it('the invoice of a quote shows the quote’s template, with the quote’s texts, and no other is chosen', async () => {
    const s = await setup('q1', MAKER);
    await s.result('invoice.template.list', templateList());
    expect(s.sheet.ready.value).toBe(false);
    await s.result('invoice.quote.get', { ...QUOTE, status: 'accepted', template: { id: 't2', name: 'Weddings' } });
    await flush();
    expect(s.sheet.ready.value).toBe(true);
    expect([s.sheet.templates.current.value?.id, s.sheet.draft.notes.value]).toEqual(['t2', QUOTE.notes]);
    expect(s.sheet.templates.canChoose.value).toBe(false);
    expect(s.sent().filter((sent) => sent.path === TEMPLATE_READ)).toEqual([]);
  });
});
