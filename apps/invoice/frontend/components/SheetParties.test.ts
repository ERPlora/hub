import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import type { DraftLine } from './lines';
import SheetParties from './SheetParties.vue';

const ISSUER = { legal_name: 'ERPlora Cloud SL', vat_number: 'B27593136', address_line: 'Avenida de Lisboa 17, 28822 Coslada' };
const CARD = { customer_id: 'c9', customer_name: 'Foster Food SL', customer_tax_id: 'B12345678', customer_address: 'C/ Cerrajeros 19, 28830 San Fernando', customer_country: 'ES' };

async function setup(extra: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  const name = ref('Foster Food SL');
  const contact = ref('');
  const Host = defineComponent(() => () =>
    h(SheetParties, {
      issuer: ISSUER,
      card: CARD,
      customerName: name.value,
      'onUpdate:customerName': (now: string) => (name.value = now),
      contact: contact.value,
      'onUpdate:contact': (now: string) => (contact.value = now),
      ...extra,
    }, slots),
  );
  const m = await mountInvoice(Host, { stubs: { CustomerSearch: { template: '<div data-testid="customer-search-stub" />' } } });
  return { ...m, name, contact };
}

describe('SheetParties', () => {
  it('puts the issuer with its tax details and the customer with its card’s', async () => {
    const s = await setup();
    expect(s.find('sheet-issuer').text()).toContain('ERPlora Cloud SL');
    expect(s.find('sheet-issuer').findAll('span').map((line) => line.text())).toEqual(['B27593136', ISSUER.address_line]);
    expect(s.find('sheet-customer-details').text()).toContain('B12345678');
    expect(s.find('sheet-customer-details').text()).toContain('C/ Cerrajeros 19');
    expect(s.find('customer-search-stub').exists()).toBe(true);
  });

  it('puts the issuer’s tax ID as its documents print it: with the country’s prefix while it is in the ROI', async () => {
    const s = await setup({ issuer: { ...ISSUER, tax_id: 'B27593136', vat_number: 'ESB27593136' } });
    expect(s.find('sheet-issuer').findAll('span').map((line) => line.text())).toEqual(['ESB27593136', ISSUER.address_line]);
  });

  it('writes the customer’s name and «Attention of», which belongs to this quote alone', async () => {
    const s = await setup();
    await s.find('sheet-customer-name').setValue('Foster Food');
    await s.find('sheet-contact').setValue('Coral Verde');
    expect([s.name.value, s.contact.value]).toEqual(['Foster Food', 'Coral Verde']);
    expect(s.find('sheet-contact').attributes('aria-label')).toBe('Attention of');
  });

  it('says under the customer what it lacks', async () => {
    const s = await setup({ customerError: 'Enter the customer’s name or choose their card.' });
    expect(s.find('sheet-customer-error').text()).toBe('Enter the customer’s name or choose their card.');
  });

  it('says under «Attention of» what the server refused of it', async () => {
    const s = await setup({ contactError: 'Ensure this value has at most 120 characters.' });
    expect(s.find('sheet-contact-error').text()).toBe('Ensure this value has at most 120 characters.');
    expect(s.find('sheet-contact').attributes('aria-invalid')).toBe('true');
    expect((await setup()).find('sheet-contact-error').exists()).toBe(false);
  });

  it('reads as the paper prints it once the quote can no longer change', async () => {
    const s = await setup({ readonly: true, contact: 'Coral Verde' });
    expect(s.find('sheet-customer-name').exists()).toBe(false);
    expect(s.find('customer-search-stub').exists()).toBe(false);
    expect(s.find('sheet-customer').text()).toContain('Foster Food SL');
    expect(s.find('sheet-customer').text()).toContain('Attention of: Coral Verde');
  });

  it('a sheet that hands its own customer fields shows them in place of the name and the card, keeping «Attention of»', async () => {
    const s = await setup({ card: null, customerName: undefined }, { customer: () => h('div', { 'data-testid': 'own-customer' }) });
    expect(s.find('own-customer').exists()).toBe(true);
    expect(s.find('sheet-customer-name').exists()).toBe(false);
    expect(s.find('customer-search-stub').exists()).toBe(false);
    expect(s.find('sheet-contact').exists()).toBe(true);
    expect(s.find('sheet-issuer').text()).toContain('ERPlora Cloud SL');
  });

  it('paints the customer the assistant proposes under the sheet’s own while it is written, and not on the paper', async () => {
    const { proposals, propose } = sheetProposals(ref<DraftLine[]>([]), undefined, { find: async () => null, take: vi.fn() });
    await propose({ customer: { name: 'Bodas Mar SL' } });
    const s = await setup({ proposals });
    expect(s.find('sheet-customer').find('[data-testid="sheet-proposal-1-customer"]').text()).toContain('Bodas Mar SL');
    const paper = await setup({ proposals, readonly: true });
    expect(paper.find('sheet-proposal-1').exists()).toBe(false);
  });
});
