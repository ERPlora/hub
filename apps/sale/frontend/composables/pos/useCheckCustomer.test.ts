// The customer of the check on the till (CUSTOMER-F19, TABLE-F32), through Customers' operations: the one chosen here is
// linked to the check, a resumed check reads its customer back, and while there is a check its link is followed live, so
// a customer put on it or taken off it elsewhere reaches the till; the first answer of a check is only where it starts.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { MANAGER, mountComposable, settle } from '../../__tests__/mount-sale';
import { useCheckCustomer } from './useCheckCustomer';

const LUCIA_CARD = {
  id: 'c1',
  name: 'Lucía',
  company_name: '',
  tax_id: '',
  address: 'Calle Mayor 1',
  postal_code: '28001',
  city: 'Madrid',
  country: 'ES',
};
const LUCIA = {
  customer_id: 'c1',
  customer_name: 'Lucía',
  display_name: 'Lucía',
  customer_tax_id: '',
  customer_address: 'Calle Mayor 1, 28001 Madrid, Spain',
  customer_country: 'ES',
};

async function setup({ check = 'o1' as string | null, permissions = MANAGER.permissions } = {}) {
  const orderId = shallowRef<string | null>(check);
  const follow = vi.fn();
  let customer!: ReturnType<typeof useCheckCustomer>;
  const m = await mountComposable(
    () => {
      customer = useCheckCustomer({ orderId, follow });
    },
    { session: { ...MANAGER, permissions } },
  );
  const cardReads = () => m.sent().filter((c) => c.path === '/api/customer/customers/detail').map((c) => c.query.id);
  return { ...m, customer, orderId, follow, cardReads };
}

/** The live answers of `o1`, one after the other: where it starts, then `next`. */
async function heard(s: Awaited<ReturnType<typeof setup>>, first: string | null, next: string | null) {
  s.customer.onLinked({ order_id: 'o1', customer_id: first });
  s.customer.onLinked({ order_id: 'o1', customer_id: next });
  await settle();
}

describe('useCheckCustomer', () => {
  it('follows the customer of the check with a check and the right to read customers', async () => {
    expect((await setup()).customer.followsCustomer.value).toBe(true);
    expect((await setup({ check: null })).customer.followsCustomer.value).toBe(false);
    const noReading = MANAGER.permissions.filter((p) => p !== 'customer.view');
    expect((await setup({ permissions: noReading })).customer.followsCustomer.value).toBe(false);
  });

  it('a customer put on the check elsewhere is read from her card and shown', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/customers/detail': [200, LUCIA_CARD] });
    await heard(s, null, 'c1');
    expect(s.cardReads()).toEqual(['c1']);
    expect(s.customer.customer.value).toEqual(LUCIA);
  });

  it('the first answer of a check is where it starts: it changes nothing on the till', async () => {
    const s = await setup();
    s.customer.onLinked({ order_id: 'o1', customer_id: 'c1' });
    await settle();
    expect(s.cardReads()).toEqual([]);
    expect(s.customer.customer.value).toBeNull();
  });

  it('an answer about another check changes nothing', async () => {
    const s = await setup();
    s.customer.onLinked({ order_id: 'o2', customer_id: null });
    s.customer.onLinked({ order_id: 'o2', customer_id: 'c1' });
    await settle();
    expect(s.cardReads()).toEqual([]);
  });

  it('a check put on the till starts again from its own first answer', async () => {
    const s = await setup();
    s.customer.onLinked({ order_id: 'o1', customer_id: null });
    s.orderId.value = 'o2';
    s.customer.onLinked({ order_id: 'o2', customer_id: 'c1' });
    await settle();
    expect(s.cardReads()).toEqual([]);
  });

  it('a customer taken off the check elsewhere leaves the till', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/orders/link': [200, { order_id: 'o1', customer_id: 'c1' }] });
    s.customer.onCustomer(LUCIA);
    await heard(s, 'c1', null);
    expect(s.customer.customer.value).toBeNull();
  });

  it('the same answer again (another card changed) does not undo the customer chosen here while her link is on its way', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/orders/link': () => new Promise<Response>(() => {}) });
    s.customer.onLinked({ order_id: 'o1', customer_id: null });
    s.customer.onCustomer(LUCIA);
    s.customer.onLinked({ order_id: 'o1', customer_id: null });
    await settle();
    expect(s.customer.customer.value).toEqual(LUCIA);
  });

  it('the customer the till already shows is not read again', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/orders/link': [200, { order_id: 'o1', customer_id: 'c1' }] });
    s.customer.onCustomer(LUCIA);
    await heard(s, null, 'c1');
    expect(s.cardReads()).toEqual([]);
    expect(s.customer.customer.value).toEqual(LUCIA);
  });

  it('a card that cannot be read is said, and the till keeps what it showed', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/customers/detail': [500, { error: { code: 'internal_error', message: 'boom' } }] });
    await heard(s, null, 'c1');
    expect(toastError).toHaveBeenCalledWith("The check's customer could not be read. Choose them again if the sale needs one.");
    expect(s.customer.customer.value).toBeNull();
  });

  it('a card read for a check that left the till is not shown on the one there now', async () => {
    const s = await setup();
    let answer!: (body: unknown) => void;
    s.answerBy({ '/api/customer/customers/detail': () => new Promise<Response>((r) => (answer = (body) => r(Response.json(body)))) });
    await heard(s, null, 'c1');
    s.orderId.value = 'o2';
    answer(LUCIA_CARD);
    await settle();
    expect(s.customer.customer.value).toBeNull();
  });

  it('its own link changes the check: the check is read again before the till counts it linked', async () => {
    const s = await setup();
    let answer!: () => void;
    const check = { id: 'o1', version: 2 };
    s.answerBy({
      '/api/customer/orders/link': () => new Promise<Response>((r) => (answer = () => r(Response.json({ order_id: 'o1', customer_id: 'c1' })))),
      '/api/sale/orders/detail': [200, check],
    });
    s.customer.onCustomer(LUCIA);
    const linked = vi.fn();
    void s.customer.linked().then(linked);
    await settle();
    expect(linked).not.toHaveBeenCalled();
    answer();
    await settle();
    expect(s.follow).toHaveBeenCalledWith(check);
    expect(linked).toHaveBeenCalled();
  });

  it('a link refused is said and still leaves the till ready to charge', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/orders/link': [404, { error: { code: 'customer.customer_unavailable', message: 'Gone.' } }] });
    s.customer.onCustomer(LUCIA);
    await s.customer.linked();
    expect(toastError).toHaveBeenCalledWith('Gone.');
    expect(s.follow).not.toHaveBeenCalled();
  });

  describe('reading the customer again', () => {
    const detail = '/api/customer/customers/detail';
    const link = (customer_id: string | null) => ({ '/api/customer/orders/customer': [200, { order_id: 'o1', customer_id }] as [number, unknown] });

    it('brings the one another device put on the check, before the live answer comes', async () => {
      const s = await setup();
      s.customer.onLinked({ order_id: 'o1', customer_id: null });
      s.answerBy({ ...link('c1'), [detail]: [200, LUCIA_CARD] });
      expect(await s.customer.readCustomer()).toBe(true);
      expect(s.customer.customer.value).toEqual(LUCIA);
    });

    it('waits for the card a live answer is already reading', async () => {
      const s = await setup();
      let card!: () => void;
      s.answerBy({ ...link('c1'), [detail]: () => new Promise<Response>((r) => (card = () => r(Response.json(LUCIA_CARD)))) });
      await heard(s, null, 'c1');
      const done = vi.fn();
      void s.customer.readCustomer().then(done);
      await settle();
      expect(done).not.toHaveBeenCalled();
      card();
      await settle();
      expect(done).toHaveBeenCalledWith(true);
      expect(s.cardReads()).toEqual(['c1']);
    });

    it('says no while her card cannot be read, and reads it again the next time', async () => {
      const s = await setup();
      s.answerBy({ ...link('c1'), [detail]: [500, { error: { code: 'internal_error', message: 'boom' } }] });
      await heard(s, null, 'c1');
      expect(await s.customer.readCustomer()).toBe(false);
      s.answerBy({ ...link('c1'), [detail]: [200, LUCIA_CARD] });
      expect(await s.customer.readCustomer()).toBe(true);
      expect(s.customer.customer.value).toEqual(LUCIA);
    });

    it('says no when the check’s customer cannot be asked', async () => {
      const s = await setup();
      s.answerBy({ '/api/customer/orders/customer': [500, { error: { code: 'internal_error', message: 'boom' } }] });
      expect(await s.customer.readCustomer()).toBe(false);
    });

    it('asks nothing without the right to read customers: the charge goes to whoever the check is for', async () => {
      const s = await setup({ permissions: MANAGER.permissions.filter((p) => p !== 'customer.view') });
      expect(await s.customer.readCustomer()).toBe(true);
      expect(s.sent().some((c) => c.path === '/api/customer/orders/customer')).toBe(false);
    });
  });

  it('clearing leaves no customer and nothing read back', async () => {
    const s = await setup();
    s.answerBy({ '/api/customer/orders/link': [200, { order_id: 'o1', customer_id: 'c1' }] });
    s.customer.onCustomer(LUCIA);
    s.customer.customerRead.value = 'o1';
    s.customer.clear();
    expect(s.customer.customer.value).toBeNull();
    expect(s.customer.customerRead.value).toBeNull();
  });
});
