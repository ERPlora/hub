// The facts of an open document in a grid, the same on an invoice (INVOICE-F17) and a quote (INVOICE-F31): each one
// named by its label and hooked by the page's prefix and its key, then any other the page writes after them.
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import DocumentFacts from './DocumentFacts.vue';

const marked = (testid: string) => () => h('span', { 'data-testid': testid });

describe('DocumentFacts', () => {
  it('names each fact by its label, hooked by the page’s prefix and its key, then what the page adds', async () => {
    const Host = defineComponent({
      setup: () => () =>
        h(
          DocumentFacts,
          { testid: 'quote-detail', fields: [{ key: 'customer', label: 'Customer', value: 'Reformas Lema SL' }, { key: 'date', label: 'Date', value: '20/11/2026' }] },
          { default: marked('extra') },
        ),
    });
    const m = await mountInvoice(Host);
    expect(m.wrapper.findAll('dt').map((dt) => dt.text())).toEqual(['Customer', 'Date']);
    expect([m.find('quote-detail-customer').text(), m.find('quote-detail-date').text()]).toEqual(['Reformas Lema SL', '20/11/2026']);
    expect(m.wrapper.find('dl [data-testid=extra]').exists()).toBe(true);
  });

  it('says a fact of several things one under the other, each hooked by its key', async () => {
    const m = await mountInvoice(DocumentFacts, {
      props: { testid: 'quote-detail', fields: [{ key: 'emailed', label: 'Email', value: ['Sent to ana@example.com', 'Not sent to luis@example.com'] }] },
    });
    expect(m.wrapper.findAll('[data-testid="quote-detail-emailed"]').map((dd) => dd.text())).toEqual(['Sent to ana@example.com', 'Not sent to luis@example.com']);
  });

  it('a fact that names other documents links to each, which opens it', async () => {
    const m = await mountInvoice(DocumentFacts, {
      props: {
        testid: 'invoice-detail',
        fields: [{ key: 'rectifications', label: 'Rectifying invoices', links: [{ id: 'r1', number: 'RECT-2026-000001', to: '/invoice/invoices/r1' }, { id: 'r2', number: 'RECT-2026-000002', to: '/invoice/invoices/r2' }] }],
      },
    });
    const links = m.find('invoice-detail-rectifications').findAll('[data-testid="invoice-detail-rectifications-link"]');
    expect(links.map((link) => plain(link.text()))).toEqual(['RECT-2026-000001', 'RECT-2026-000002']);
    expect(links.map((link) => link.attributes('href'))).toEqual(['/invoice/invoices/r1', '/invoice/invoices/r2']);
    const push = vi.spyOn(m.router, 'push');
    await click(links[1].element);
    expect(push).toHaveBeenCalledWith('/invoice/invoices/r2');
  });
});
