import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import type { DraftLine } from './lines';
import SheetProposedCustomer from './SheetProposedCustomer.vue';

const CARD: CustomerSnapshot = { customer_id: 'c1', customer_name: 'Bodas Mar SL', customer_tax_id: 'B12345678', customer_address: 'Calle Mayor 1, 36201 Vigo, Spain', customer_country: 'ES' };
const WEDDINGS = { name: 'Bodas Mar, S.L.', tax_id: 'B-12345678', address: 'Calle Mayor 1', attention: 'Marta Ríos' };

async function setup(card: CustomerSnapshot | null, locale: 'en' | 'es' = 'en') {
  const take = vi.fn();
  const { proposals, propose } = sheetProposals(ref<DraftLine[]>([]), undefined, { find: async () => card, take });
  await propose({ customer: WEDDINGS });
  const m = await mountInvoice(SheetProposedCustomer, { props: { proposals }, locale });
  return { ...m, take, proposals, text: () => m.find('sheet-proposal-1-customer').text() };
}

describe('SheetProposedCustomer', () => {
  it('paints the customer waiting as the sheet would put them: their card’s name, tax ID and address, and who it is for', async () => {
    const s = await setup(CARD);
    expect(s.text()).toContain('Bodas Mar SL');
    expect(s.text()).toContain('B12345678');
    expect(s.text()).toContain('Calle Mayor 1, 36201 Vigo, Spain');
    expect(s.text()).toContain('Attention of: Marta Ríos');
    expect(s.find('sheet-proposal-1').text()).toContain('Proposed by the assistant');
    expect(s.find('sheet-proposal-1-accept').attributes('aria-label')).toBe('Accept: Bodas Mar SL');
  });

  it('a customer no card of Customers is shows only the name that goes on the sheet', async () => {
    const s = await setup(null);
    expect(s.text()).toContain('Bodas Mar, S.L.');
    expect(s.text()).not.toContain('B-12345678');
    expect(s.text()).not.toContain('Calle Mayor 1');
  });

  it('«Accept» puts the customer on the sheet and «Undo» takes them away', async () => {
    const accepted = await setup(CARD);
    await click(accepted.find('sheet-proposal-1-accept').element);
    await flush();
    expect(accepted.take).toHaveBeenCalledWith({ card: CARD, name: 'Bodas Mar, S.L.', attention: 'Marta Ríos' });
    expect(accepted.find('sheet-proposal-1').exists()).toBe(false);
    const undone = await setup(CARD);
    await click(undone.find('sheet-proposal-1-undo').element);
    await flush();
    expect([undone.take.mock.calls.length, undone.proposals.count.value]).toEqual([0, 0]);
  });

  it('says it in Spanish', async () => {
    const s = await setup(CARD, 'es');
    expect(s.text()).toContain('A la atención de: Marta Ríos');
    expect(s.find('sheet-proposal-1-undo').attributes('aria-label')).toBe('Deshacer: Bodas Mar SL');
  });
});
