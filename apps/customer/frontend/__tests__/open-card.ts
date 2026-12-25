// The customer card open at its own address, for the tests of CustomerDetailPage: the stream it follows, its result and
// the gestures on it.
import CustomerDetailPage from '../pages/CustomerDetailPage.vue';
import { flush, type MountOptions, mountCustomer } from './mount-customer';

export const CARD = 'customer.customer.detail';

/** The card `c1` with its stream open; `show` answers it. */
export async function openCard(options: MountOptions = {}) {
  const m = await mountCustomer(CustomerDetailPage, { props: { id: 'c1' }, path: '/customer/customers/c1', attachTo: document.body, ...options });
  const call = await m.live();
  const show = (card: unknown, rev = 1) => m.result(call, CARD, card, rev);
  const testid = (id: string) => m.wrapper.find(`[data-testid="${id}"]`);
  const click = async (id: string) => {
    await m.wrapper.get(`[data-testid="${id}"]`).trigger('click');
    await flush();
  };
  return { ...m, call, show, testid, click };
}
