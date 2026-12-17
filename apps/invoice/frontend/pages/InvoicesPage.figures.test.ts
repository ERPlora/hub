// Invoicing → Invoices (INVOICE-F16): the strip of figures over the list adds up what the list shows, with its search and
// its filters, and pressing a figure filters the list by that status, from the first page.
import { StatStrip } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { errorFrame, flush } from '../__tests__/mount-invoice';
import { OP, PAGE, setup } from '../__tests__/invoices-page';
import InvoiceListFigures from '../components/InvoiceListFigures.vue';

const TOTALS = 'invoice.invoice.totals';
const LIST = { sort: 'issued_at', dir: 'desc', limit: 50, offset: 0 };

describe('InvoicesPage: the figures over the list', () => {
  it('add up the whole list at first, and follow its search and filters, its status apart', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.params(TOTALS)).toEqual([{}]);
    await s.emit('update:search', '  pérez ');
    await s.filter({ status: 'paid', invoice_type: 'F1', total_amount_from: '10' });
    expect(s.params(TOTALS)).toEqual([{ search: 'pérez', invoice_type: 'F1', total_amount_from: 1000 }]);
    expect(s.wrapper.findComponent(InvoiceListFigures).props('params')).toMatchObject({ status: 'paid' });
  });

  it('picking «Still to collect» filters the list by that status from the first page, and picking none shows them all', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.filter({ invoice_type: 'F1' });
    const strip = () => s.wrapper.getComponent(StatStrip);
    strip().vm.$emit('pick', 'pending');
    await flush();
    expect(s.params()).toEqual([{ status: 'pending', invoice_type: 'F1', ...LIST }]);
    expect(s.prop('filters')).toEqual({ invoice_type: 'F1', status: 'pending' });
    expect(strip().props('picked')).toBe('pending');
    strip().vm.$emit('pick', null);
    await flush();
    expect(s.params()).toEqual([{ invoice_type: 'F1', ...LIST }]);
    expect(s.prop('filters')).toEqual({ invoice_type: 'F1' });
  });

  it('are not there when the app is not active', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'app_inactive'));
    await flush();
    expect(s.wrapper.findComponent(InvoiceListFigures).exists()).toBe(false);
  });
});
