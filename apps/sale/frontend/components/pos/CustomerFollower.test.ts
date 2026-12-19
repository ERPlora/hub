// The customer of the check on screen (TABLE-F32, CUSTOMER-F19): Customers' `customer.order.customer` for that check,
// followed live. Renderless: the page mounts it only while there is a check and the person may read customers. It
// hands up every answer; what the till does with each one is `useCheckCustomer`'s.
import { describe, expect, it } from 'vitest';

import { errorFrame, mountSale } from '../../__tests__/mount-sale';
import CustomerFollower from './CustomerFollower.vue';

const OP = 'customer.order.customer';

async function setup(orderId = 'o1') {
  const m = await mountSale(CustomerFollower, { props: { orderId } });
  await m.live();
  return m;
}

describe('CustomerFollower', () => {
  it('follows the customer of the check on screen', async () => {
    const m = await setup();
    expect(m.params(OP)).toEqual([{ order_id: 'o1' }]);
  });

  it('hands up each answer, the first one included', async () => {
    const m = await setup();
    await m.result(OP, { order_id: 'o1', customer_id: null });
    await m.result(OP, { order_id: 'o1', customer_id: 'c1' }, {}, 2);
    expect(m.wrapper.emitted('linked')).toEqual([[{ order_id: 'o1', customer_id: null }], [{ order_id: 'o1', customer_id: 'c1' }]]);
  });

  it('an answer that cannot be read hands up nothing', async () => {
    const m = await setup();
    m.net.lastStream().push(errorFrame(m.subId(OP), 'permission_denied'));
    await m.reopen();
    expect(m.wrapper.emitted('linked')).toBeUndefined();
  });
});
