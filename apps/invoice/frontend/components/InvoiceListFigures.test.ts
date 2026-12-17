// The strip of figures over the Invoices list (INVOICE-F16): what its documents add up to, what is still to be collected
// and what is overdue, for the list's search and filters but its status, which is what a figure picks: the library's
// StatStrip with the app's reading, words and statuses. The figure the list shows is picked; picking another sets its
// status, and picking none (the picked one again) or «Invoiced» shows every status.
import { StatStrip } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { business, errorFrame, flush, mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import InvoiceListFigures from './InvoiceListFigures.vue';

const OP = 'invoice.invoice.totals';
const TOTALS = {
  invoiced_amount: 1452000,
  invoiced_count: 12,
  pending_amount: 133100,
  pending_count: 3,
  overdue_amount: 0,
  overdue_count: 0,
};
const FILTERS = { search: 'Lema', invoice_type: 'F1', issue_date_from: '2026-12-01' };

async function setup(params: Record<string, unknown> = FILTERS, locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(InvoiceListFigures, { path: '/invoice/invoices', locale, props: { params } });
  const call = await m.live();
  await m.result('base.business.get', business());
  const strip = () => m.wrapper.getComponent(StatStrip);
  type Figure = { key: string; label: string; value?: string | null; note?: string; icon: string; tone?: number };
  const figures = () => strip().props('figures') as Figure[];
  const shown = () => figures().map((f) => [f.label, plain(f.value ?? ''), f.note]);
  return { ...m, call, strip, figures, shown };
}

describe('InvoiceListFigures', () => {
  it('adds up the list with its search and filters, never its status, and is loading until it answers', async () => {
    const s = await setup({ ...FILTERS, status: 'paid' });
    expect(s.params(OP)).toEqual([FILTERS]);
    expect([s.strip().props('loading'), s.strip().props('testid')]).toEqual([true, 'invoice-list-figures']);
  });

  it('says what is invoiced, still to collect and overdue, with how many invoices, in Spanish', async () => {
    const s = await setup(FILTERS, 'es');
    await s.result(OP, TOTALS);
    expect(s.strip().props('label')).toBe('Totales de la lista');
    expect(s.shown()).toEqual([
      ['Facturado', '14.520,00 €', '12 facturas'],
      ['Pendiente de cobro', '1.331,00 €', '3 facturas'],
      ['Vencido', '0,00 €', '0 facturas'],
    ]);
    expect(s.figures().map((f) => [f.key, f.icon, f.tone])).toEqual([
      ['invoiced', 'ion:receipt-outline', 4],
      ['pending', 'ion:time-outline', 5],
      ['overdue', 'ion:alert-circle-outline', 3],
    ]);
  });

  it('says one invoice in the singular, in English', async () => {
    const s = await setup();
    await s.result(OP, { ...TOTALS, overdue_amount: 1210, overdue_count: 1 });
    expect(s.shown()[2]).toEqual(['Overdue', '€12.10', '1 invoice']);
  });

  it.each([
    [undefined, 'invoiced'],
    ['pending', 'pending'],
    ['overdue', 'overdue'],
    ['issued', null],
    ['paid', null],
  ])('with the list showing status %s, the figure picked is %s', async (status, picked) => {
    const s = await setup(status ? { status } : {});
    expect(s.strip().props('picked')).toBe(picked);
  });

  it('picking a figure sets its status; «Invoiced», or none, shows every status', async () => {
    const s = await setup({});
    for (const key of ['pending', 'overdue', 'invoiced', null]) s.strip().vm.$emit('pick', key);
    expect(s.wrapper.emitted('pick')).toEqual([['pending'], ['overdue'], [undefined], [undefined]]);
  });

  it('a failed read says so on the strip, and Retry asks again', async () => {
    const s = await setup();
    await s.result(OP, TOTALS);
    s.call.push(errorFrame(s.subId(OP), 'invoice.boom'));
    await flush();
    expect([s.strip().props('error'), s.figures().map((f) => f.value)]).toEqual([true, [null, null, null]]);
    const failed = s.net.lastStream();
    s.strip().vm.$emit('retry');
    await s.reopen();
    expect(s.net.lastStream()).not.toBe(failed);
  });
});
