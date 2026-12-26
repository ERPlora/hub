// The customer another device puts on the check of the till, read at once when a charge was refused because the check
// changed: the answer says whether the till shows her, so nobody else is charged meanwhile.
import { useCommand } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { type CustomerSnapshot, snapshotOf } from '../../../../customer/frontend/components/CustomerSearch.vue';
import { mountComposable, settle } from '../../__tests__/mount-sale';
import { useFollowedCustomer } from './useFollowedCustomer';

const DETAIL = '/api/customer/customers/detail';
const LUCIA_CARD = { id: 'c1', name: 'Lucía', company_name: '', tax_id: '', address: 'Calle Mayor 1', postal_code: '28001', city: 'Madrid', country: 'ES' };
const LUCIA = {
  customer_id: 'c1',
  customer_name: 'Lucía',
  display_name: 'Lucía',
  customer_tax_id: '',
  customer_address: 'Calle Mayor 1, 28001 Madrid, Spain',
  customer_country: 'ES',
};
const link = (customer_id: string | null) => ({ '/api/customer/orders/customer': [200, { order_id: 'o1', customer_id }] as [number, unknown] });

async function setup(follows = true) {
  const customer = shallowRef<CustomerSnapshot | null>(null);
  let followed!: ReturnType<typeof useFollowedCustomer>;
  const m = await mountComposable(() => {
    const cardOf = useCommand('customer.customer.detail');
    followed = useFollowedCustomer({
      orderId: shallowRef('o1'),
      customer,
      follows: shallowRef(follows),
      showCard: async (_orderId, id) => {
        customer.value = snapshotOf(await cardOf.run({ id }), 'en');
      },
    });
  });
  const cardReads = () => m.sent().filter((c) => c.path === DETAIL).map((c) => c.query.id);
  return { ...m, ...followed, customer, cardReads };
}

type Setup = Awaited<ReturnType<typeof setup>>;

/** The live answers of a check with nobody and then, from another device, Lucía. */
async function putElsewhere(s: Setup): Promise<void> {
  void s.onLinked({ order_id: 'o1', customer_id: null });
  void s.onLinked({ order_id: 'o1', customer_id: 'c1' });
  await settle();
}

/** Her card can be read: she is the customer of the till. */
async function expectLucia(s: Setup): Promise<void> {
  s.answerBy({ ...link('c1'), [DETAIL]: [200, LUCIA_CARD] });
  expect(await s.readCustomer()).toBe(true);
  expect(s.customer.value).toEqual(LUCIA);
}

describe('useFollowedCustomer: reading the customer again', () => {
  it('brings the one another device put on the check, before the live answer comes', async () => {
    const s = await setup();
    s.onLinked({ order_id: 'o1', customer_id: null });
    await expectLucia(s);
  });

  it('brings her too when no live answer of the check has come yet', async () => {
    await expectLucia(await setup());
  });

  it('waits for the card a live answer is already reading', async () => {
    const s = await setup();
    let card!: () => void;
    s.answerBy({ ...link('c1'), [DETAIL]: () => new Promise<Response>((r) => (card = () => r(Response.json(LUCIA_CARD)))) });
    await putElsewhere(s);
    const done = vi.fn();
    void s.readCustomer().then(done);
    await settle();
    expect(done).not.toHaveBeenCalled();
    card();
    await settle();
    expect(done).toHaveBeenCalledWith(true);
    expect(s.cardReads()).toEqual(['c1']);
  });

  it('says no while her card cannot be read, and reads it again the next time', async () => {
    const s = await setup();
    s.answerBy({ ...link('c1'), [DETAIL]: [500, { error: { code: 'internal_error', message: 'boom' } }] });
    await putElsewhere(s);
    expect(await s.readCustomer()).toBe(false);
    await expectLucia(s);
  });

  it('says no when the check’s customer cannot be asked', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/orders/customer': [500, { error: { code: 'internal_error', message: 'boom' } }] });
    expect(await s.readCustomer()).toBe(false);
  });

  it('asks nothing without the right to read customers: the charge goes to whoever the check is for', async () => {
    const s = await setup(false);
    expect(await s.readCustomer()).toBe(true);
    expect(s.sent().some((c) => c.path === '/api/customer/orders/customer')).toBe(false);
  });
});
