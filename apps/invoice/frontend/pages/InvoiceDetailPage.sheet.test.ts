// What the open invoice says besides its lines and totals (INVOICE-F17): whom it is addressed to, under its customer,
// and its free blocks, above the lines or under the totals by where the lines' mark stands.
import { describe, expect, it } from 'vitest';

import { INVOICE, setup } from '../__tests__/invoice-detail';
import DocumentBlocks from '../components/DocumentBlocks.vue';
import InvoiceLinesTable from '../components/InvoiceLinesTable.vue';
import InvoiceTotals from '../components/InvoiceTotals.vue';
import type { DocumentBlockOut } from '../operations/fields';

const OBJECT: DocumentBlockOut = { kind: 'text', title: 'Object', body: 'Kitchen' };
const PLANS: DocumentBlockOut = { kind: 'annex', title: 'Plans', body: 'Floor 1' };

async function opened(fields: { customer_contact?: string; blocks?: DocumentBlockOut[] } = {}, locale: 'en' | 'es' = 'en') {
  const s = await setup({ locale });
  await s.show({ ...INVOICE, ...fields });
  const blocks = () => s.wrapper.findAllComponents(DocumentBlocks).filter((shown) => String(shown.props('testid')).startsWith('invoice-detail-'));
  return { ...s, blocks };
}

const follows = (first: Element, then: Element) => !!(first.compareDocumentPosition(then) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('InvoiceDetailPage: its contact and its blocks', () => {
  it('says whom it is addressed to right under its customer', async () => {
    const s = await opened({ customer_contact: 'Marta Ruiz' });
    const contact = s.find('invoice-detail-customer-contact');
    expect([contact.text(), contact.element.previousElementSibling?.textContent]).toEqual(['Marta Ruiz', 'Attention of']);
    expect(s.find('invoice-detail-customer').element.parentElement?.nextElementSibling).toBe(contact.element.parentElement);
    const es = await opened({ customer_contact: 'Marta Ruiz' }, 'es');
    expect(es.find('invoice-detail-customer-contact').element.previousElementSibling?.textContent).toBe('A la atención de');
  });

  it('paints the blocks before the mark above the lines and the ones after it under the totals', async () => {
    const s = await opened({ blocks: [OBJECT, { kind: 'lines' }, PLANS] });
    const [before, after] = s.blocks();
    expect([before.props('blocks'), after.props('blocks')]).toEqual([[OBJECT], [PLANS]]);
    expect(follows(before.element, s.wrapper.findComponent(InvoiceLinesTable).element)).toBe(true);
    expect(follows(s.wrapper.findComponent(InvoiceTotals).element, after.element)).toBe(true);
  });

  it('addressed to no one and without blocks, says neither', async () => {
    const s = await opened();
    expect(s.find('invoice-detail-customer-contact').exists()).toBe(false);
    expect(s.blocks().map((shown) => shown.props('blocks'))).toEqual([[], []]);
  });
});
