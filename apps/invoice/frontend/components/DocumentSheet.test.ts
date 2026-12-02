// The open document's sheet, the same for an invoice (INVOICE-F17) and a quote (INVOICE-F31): its title with its
// status and the header's buttons, the notices under it, then a card with what the page puts in it and the buttons
// at its foot.
import { StatusPill } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import DocumentSheet from './DocumentSheet.vue';

const marked = (testid: string) => () => h('span', { 'data-testid': testid });

async function sheet() {
  const Host = defineComponent({
    setup: () => () =>
      h(
        DocumentSheet,
        { testid: 'quote-detail', title: 'Quote PRE-2026-000001', status: 'Pending', tone: 'info' },
        { actions: marked('header-button'), notices: marked('notice'), default: marked('body'), footer: marked('footer-button') },
      ),
  });
  return mountInvoice(Host);
}

describe('DocumentSheet', () => {
  it('says the title and the status, with the header’s buttons beside them', async () => {
    const m = await sheet();
    expect(m.find('quote-detail-title').text()).toBe('Quote PRE-2026-000001');
    const pill = m.wrapper.findComponent(StatusPill);
    expect([pill.attributes('data-testid'), pill.props('label'), pill.props('tone')]).toEqual(['quote-detail-status', 'Pending', 'info']);
    expect(m.wrapper.find('header [data-testid=header-button]').exists()).toBe(true);
  });

  it('puts the notices under the header, the body in the card and the footer’s buttons at its foot', async () => {
    const m = await sheet();
    const order = m.wrapper.findAll('[data-testid]').map((el) => el.attributes('data-testid'));
    expect(order.filter((id) => ['notice', 'body', 'quote-detail-actions', 'footer-button'].includes(id ?? ''))).toEqual([
      'notice',
      'body',
      'quote-detail-actions',
      'footer-button',
    ]);
    expect(m.wrapper.find('section [data-testid=quote-detail-actions] [data-testid=footer-button]').exists()).toBe(true);
  });
});
