// The customer of the check on the till (CUSTOMER-F19, TABLE-F32), through Customers' operations only.
import { useCommand } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef } from 'vue';

import { type CustomerSnapshot, snapshotOf } from '../../../../customer/frontend/components/CustomerSearch.vue';
import type { OrderOut } from '../../../../../frontend/generated/operation-types/sale';
import { useLocale } from '../useT';
import { useCustomerLink } from './useCustomerLink';
import { useFollowedCustomer } from './useFollowedCustomer';
import { useWordsOf } from './useWordsOf';

export interface CheckCustomerOptions {
  /** The check on the till; `null` with none. */
  orderId: Readonly<Ref<string | null>>;
  /** Takes the check as the server has it now. */
  follow: (check: OrderOut) => void;
}

export function useCheckCustomer(options: CheckCustomerOptions) {
  const session = useSession();
  const locale = useLocale();
  const wordsOf = useWordsOf();
  const { linkCustomer, linked } = useCustomerLink(options.follow);
  const linkOf = useCommand('customer.order.customer');
  const cardOf = useCommand('customer.customer.detail');

  const customer = shallowRef<CustomerSnapshot | null>(null);
  /** The check whose customer was read back (or found to have none). */
  const customerRead = shallowRef<string | null>(null);
  /** The link of the check on the till is followed live: a check, and the right to read customers. */
  const followsCustomer = computed(() => !!options.orderId.value && session.can('customer.view'));
  function onCustomer(next: CustomerSnapshot | null): void {
    customer.value = next;
    if (options.orderId.value) void linkCustomer(options.orderId.value, next);
  }

  /** Shows the card `customerId` on the till while `orderId` is still the check there. */
  async function showCard(orderId: string, customerId: string): Promise<void> {
    const card = await cardOf.run({ id: customerId });
    if (options.orderId.value === orderId) customer.value = snapshotOf(card, locale.value);
  }

  const { onLinked, readCustomer } = useFollowedCustomer({ orderId: options.orderId, customer, follows: followsCustomer, showCard });

  /** A resumed (or reloaded) check gets its customer back from the card linked to it. */
  async function loadCustomer(orderId: string): Promise<void> {
    try {
      const linked = await linkOf.run({ order_id: orderId });
      if (linked.customer_id && options.orderId.value === orderId) await showCard(orderId, linked.customer_id);
    } catch (error) {
      toastError(wordsOf(error, 'sale.pos.customerLoadFailed'));
    } finally {
      if (options.orderId.value === orderId) customerRead.value = orderId;
    }
  }

  /** No customer and nothing read back: the till starts afresh. */
  function clear(): void {
    customer.value = null;
    customerRead.value = null;
  }

  return { customer, customerRead, followsCustomer, linkCustomer, linked, onCustomer, loadCustomer, readCustomer, onLinked, clear };
}
