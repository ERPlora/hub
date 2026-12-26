// The links the till itself writes (CUSTOMER-F19): each changes the check, so the till has it as the server left it before
// «Charge» opens; otherwise its own link would pass for a change made on another device.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { mountComposable, settle } from '../../__tests__/mount-sale';
import { useCustomerLink } from './useCustomerLink';

const LUCIA = { customer_id: 'c1', customer_name: 'Lucía', customer_tax_id: '', customer_address: '', customer_country: 'ES' };

async function setup() {
  const follow = vi.fn();
  let links!: ReturnType<typeof useCustomerLink>;
  const m = await mountComposable(() => {
    links = useCustomerLink(follow);
  });
  return { ...m, ...links, follow };
}

describe('useCustomerLink', () => {
  it('its own link changes the check: the check is read again before the till counts it linked', async () => {
    const s = await setup();
    let answer!: () => void;
    const check = { id: 'o1', version: 2 };
    s.answerBy({
      '/api/customer/orders/link': () => new Promise<Response>((r) => (answer = () => r(Response.json({ order_id: 'o1', customer_id: 'c1' })))),
      '/api/sale/orders/detail': [200, check],
    });
    void s.linkCustomer('o1', LUCIA);
    const linked = vi.fn();
    void s.linked().then(linked);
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
    void s.linkCustomer('o1', LUCIA);
    await s.linked();
    expect(toastError).toHaveBeenCalledWith('Gone.');
    expect(s.follow).not.toHaveBeenCalled();
  });

  it('a check that could not be read again does not hold the charge: it comes by itself', async () => {
    const s = await setup();
    s.answerBy({
      '/api/customer/orders/link': [200, { order_id: 'o1', customer_id: null }],
      '/api/sale/orders/detail': [500, { error: { code: 'internal_error', message: 'boom' } }],
    });
    void s.linkCustomer('o1', null);
    await s.linked();
    expect(s.follow).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalledWith('boom');
  });
});
