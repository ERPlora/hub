// The strip of figures over the Invoices list (INVOICE-F16): what its documents add up to, what is still to be collected
// and what is overdue, for the list's search and filters but its status, which is what a figure picks. The figure the
// list shows is pressed; pressing another picks its status, and pressing the pressed one again shows every status.
import { StatCard } from '@erplora/ui/components';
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
  const cards = () => m.wrapper.findAllComponents(StatCard);
  const shown = () => cards().map((card) => [card.props('label'), plain(card.props('value') ?? ''), card.props('note')]);
  const pressed = () => cards().map((card) => card.props('pressed'));
  return { ...m, call, cards, shown, pressed };
}

describe('InvoiceListFigures', () => {
  it('adds up the list with its search and filters, never its status, and is loading until it answers', async () => {
    const s = await setup({ ...FILTERS, status: 'paid' });
    expect(s.params(OP)).toEqual([FILTERS]);
    expect(s.cards().map((card) => card.props('loading'))).toEqual([true, true, true]);
  });

  it('says what is invoiced, still to collect and overdue, with how many invoices, in Spanish', async () => {
    const s = await setup(FILTERS, 'es');
    await s.result(OP, TOTALS);
    expect(s.shown()).toEqual([
      ['Facturado', '14.520,00 €', '12 facturas'],
      ['Pendiente de cobro', '1.331,00 €', '3 facturas'],
      ['Vencido', '0,00 €', '0 facturas'],
    ]);
    expect(s.cards().map((card) => [card.props('icon'), card.props('tone')])).toEqual([
      ['ion:receipt-outline', 4],
      ['ion:time-outline', 5],
      ['ion:alert-circle-outline', 3],
    ]);
  });

  it('says one invoice in the singular, in English', async () => {
    const s = await setup();
    await s.result(OP, { ...TOTALS, overdue_amount: 1210, overdue_count: 1 });
    expect(s.shown()[2]).toEqual(['Overdue', '€12.10', '1 invoice']);
  });

  it('is a group of figures named for a screen reader', async () => {
    const s = await setup(FILTERS, 'es');
    const strip = s.find('invoice-list-figures');
    expect(strip.classes()).toEqual(expect.arrayContaining(['ep-stat-grid', 'ep-stat-grid--strip']));
    expect([strip.attributes('role'), strip.attributes('aria-label')]).toEqual(['group', 'Totales de la lista']);
  });

  it.each([
    [undefined, [true, false, false]],
    ['issued', [false, true, false]],
    ['overdue', [false, false, true]],
    ['paid', [false, false, false]],
  ])('with the list showing status %s, the figure that shows it is pressed', async (status, pressed) => {
    const s = await setup(status ? { status } : {});
    await s.result(OP, TOTALS);
    expect(s.pressed()).toEqual(pressed);
  });

  it('pressing a figure picks its status; pressing the pressed one again shows every status', async () => {
    const s = await setup({});
    await s.result(OP, TOTALS);
    for (const card of s.cards()) card.vm.$emit('press');
    expect(s.wrapper.emitted('pick')).toEqual([[undefined], ['issued'], ['overdue']]);
    await s.wrapper.setProps({ params: { status: 'overdue' } });
    s.cards()[2].vm.$emit('press');
    expect(s.wrapper.emitted('pick')?.at(-1)).toEqual([undefined]);
  });

  it('a failed read says so on every figure, with Retry', async () => {
    const s = await setup();
    await s.result(OP, TOTALS);
    s.call.push(errorFrame(s.subId(OP), 'invoice.boom'));
    await flush();
    expect(s.cards().map((card) => [card.props('error'), card.props('value')])).toEqual([
      [true, null],
      [true, null],
      [true, null],
    ]);
  });
});
