// The facts of an open document in a grid, the same on an invoice (INVOICE-F17) and a quote (INVOICE-F31): each one
// named by its label and hooked by the page's prefix and its key, then any other the page writes after them.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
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
});
