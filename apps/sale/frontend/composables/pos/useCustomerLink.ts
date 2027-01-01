// The customer the till puts on its check or takes off it (CUSTOMER-F19). The link changes the check, so the till reads
// the check again after it: «Charge» would take the till's own change for one made on another device.
import { useCommand } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';

import type { CustomerSnapshot } from '../../../../customer/frontend/components/CustomerSearch.vue';
import type { OrderOut } from '../../../../../frontend/generated/operation-types/sale';
import { useWordsOf } from './useWordsOf';

/** `follow` takes the check as the server has it after the link. */
export function useCustomerLink(follow: (check: OrderOut) => void) {
  const wordsOf = useWordsOf();
  const link = useCommand('customer.order.link');
  const checkOf = useCommand('sale.order.get');
  /** The links of this till, one after another. */
  let linking: Promise<void> = Promise.resolve();

  async function write(orderId: string, snapshot: CustomerSnapshot | null): Promise<void> {
    try {
      await link.run({ order_id: orderId, customer_id: snapshot?.customer_id ?? null });
    } catch (error) {
      toastError(wordsOf(error, 'sale.pos.customerLinkFailed'));
      return;
    }
    // Not read, the check still comes by itself: it is followed live.
    await checkOf.run({ order_id: orderId }).then(follow, () => undefined);
  }

  function linkCustomer(orderId: string, snapshot: CustomerSnapshot | null): Promise<void> {
    linking = linking.then(() => write(orderId, snapshot));
    return linking;
  }

  return { linkCustomer, linked: () => linking };
}
