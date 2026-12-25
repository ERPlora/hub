// The facts of an open document in a grid, the same on an invoice (INVOICE-F17) and a quote (INVOICE-F31): each one
// named by its label and hooked by the page's prefix and its key, then any other the page writes after them.
import { IonButton } from '@ionic/vue';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, mountInvoice } from '../__tests__/mount-invoice';
import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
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

  it('a line may say a note under it and carry a button that is only its icon, which does what it says', async () => {
    const press = vi.fn();
    const m = await mountInvoice(DocumentFacts, {
      props: {
        testid: 'quote-detail',
        fields: [
          {
            key: 'emailed',
            label: 'Email',
            value: [
              { text: 'Sent to ana@example.com', action: { icon: 'ion:download-outline', label: 'Download the sent PDF', press } },
              { text: 'Sent to luis@example.com', note: 'A copy of the PDF was not kept.' },
              'Not sent to eva@example.com',
            ],
          },
        ],
      },
    });
    const lines = m.wrapper.findAll('[data-testid="quote-detail-emailed"]');
    expect(lines.map((dd) => plain(dd.find('span').text()))).toEqual(['Sent to ana@example.com', 'Sent to luis@example.com', 'Not sent to eva@example.com']);
    const buttons = m.wrapper.findAll('[data-testid="quote-detail-emailed-action"]');
    expect(buttons).toHaveLength(1);
    expect(lines[0].find('[data-testid="quote-detail-emailed-action"]').exists()).toBe(true);
    expect(iconOnly(buttons[0])).toEqual(iconOnlyNamed('Download the sent PDF'));
    expect(lines[1].find('[data-testid="quote-detail-emailed-note"]').text()).toBe('A copy of the PDF was not kept.');
    expect(m.wrapper.findAll('[data-testid="quote-detail-emailed-note"]')).toHaveLength(1);
    await click(buttons[0].element);
    expect(press).toHaveBeenCalledOnce();
  });

  it('a line’s button that may not be pressed now is disabled', async () => {
    const m = await mountInvoice(DocumentFacts, {
      props: {
        testid: 'invoice-document',
        fields: [{ key: 'emailed', label: 'Email', value: [{ text: 'Sent', action: { icon: 'ion:download-outline', label: 'Download the sent PDF', disabled: true, press: vi.fn() } }] }],
      },
    });
    expect(m.wrapper.findComponent(IonButton).props('disabled')).toBe(true);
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

  it('a document with no page to go to is only its number, beside the ones that open', async () => {
    const m = await mountInvoice(DocumentFacts, {
      props: {
        testid: 'invoice-detail',
        fields: [{ key: 'rectifications', label: 'Rectifying invoices', links: [{ id: 'r1', number: 'RECT-2026-000001' }, { id: 'r2', number: 'RECT-2026-000002', to: '/invoice/invoices/r2' }] }],
      },
    });
    const fact = m.find('invoice-detail-rectifications');
    expect(fact.findAll('[data-testid="invoice-detail-rectifications-number"]').map((number) => plain(number.text()))).toEqual(['RECT-2026-000001']);
    expect(fact.findAll('a').map((link) => plain(link.text()))).toEqual(['RECT-2026-000002']);
  });
});
