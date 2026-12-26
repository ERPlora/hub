// The customer of the check on the till (CUSTOMER-F19, TABLE-F32), through Customers' operations only.
import { type OutputOf, useCommand } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef } from 'vue';

import { type CustomerSnapshot, snapshotOf } from '../../../../customer/frontend/components/CustomerSearch.vue';
import type { OrderOut } from '../../operations/orders';
import { useLocale } from '../useT';
import { useWordsOf } from './useWordsOf';

export interface CheckCustomerOptions {
  /** The check on the till; `null` with none. */
  orderId: Readonly<Ref<string | null>>;
  /** Takes the check as the server has it now. */
  follow: (check: OrderOut) => void;
}

type Linked = OutputOf<'customer.order.customer'>;

/** The customer a live answer about the check's link puts on the till (`null`: none), or `undefined` when it changes
 *  nothing. The first answer of a check is only where it starts: what the till shows then is its own choice or its
 *  read-back, and a link of its own may still be on its way. */
function changeOf(before: Linked | null, answer: Linked, shown: string | null): string | null | undefined {
  const now = answer.customer_id;
  if (before?.order_id !== answer.order_id || before.customer_id === now || now === shown) return undefined;
  return now;
}

export function useCheckCustomer(options: CheckCustomerOptions) {
  const session = useSession();
  const locale = useLocale();
  const wordsOf = useWordsOf();
  const link = useCommand('customer.order.link');
  const linkOf = useCommand('customer.order.customer');
  const cardOf = useCommand('customer.customer.detail');
  const checkOf = useCommand('sale.order.get');

  const customer = shallowRef<CustomerSnapshot | null>(null);
  /** The check whose customer was read back (or found to have none). */
  const customerRead = shallowRef<string | null>(null);
  /** The link of the check on the till is followed live: a check, and the right to read customers. */
  const followsCustomer = computed(() => !!options.orderId.value && session.can('customer.view'));
  /** The last live answer, to tell a change made elsewhere from the first answer of a check. */
  let heard: Linked | null = null;
  /** The card being read for the last change: whether it could be shown. */
  let showing: Promise<boolean> = Promise.resolve(true);
  /** The links of this till, one after another. */
  let linking: Promise<void> = Promise.resolve();

  /** Her link changes the check, so the till reads it again: «Charge» would take the change for another device's. */
  async function writeLink(orderId: string, snapshot: CustomerSnapshot | null): Promise<void> {
    try {
      await link.run({ order_id: orderId, customer_id: snapshot?.customer_id ?? null });
    } catch (error) {
      toastError(wordsOf(error, 'sale.pos.customerLinkFailed'));
      return;
    }
    // Not read, the check still comes by itself: it is followed live.
    await checkOf.run({ order_id: orderId }).then(options.follow, () => undefined);
  }

  function linkCustomer(orderId: string, snapshot: CustomerSnapshot | null): Promise<void> {
    linking = linking.then(() => writeLink(orderId, snapshot));
    return linking;
  }

  function onCustomer(next: CustomerSnapshot | null): void {
    customer.value = next;
    if (options.orderId.value) void linkCustomer(options.orderId.value, next);
  }

  /** Shows the card `customerId` on the till while `orderId` is still the check there. */
  async function showCard(orderId: string, customerId: string): Promise<void> {
    const card = await cardOf.run({ id: customerId });
    if (options.orderId.value === orderId) customer.value = snapshotOf(card, locale.value);
  }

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

  /** An answer about the link of the check on the till; whether the till shows its customer. One whose card could not be
   *  read counts as not heard, so the next answer reads it again. */
  function onLinked(answer: Linked): Promise<boolean> {
    const orderId = options.orderId.value;
    if (answer.order_id !== orderId) return showing;
    const before = heard;
    const now = changeOf(before, answer, customer.value?.customer_id ?? null);
    heard = answer;
    if (now === null) customer.value = null;
    else if (now)
      showing = showCard(orderId, now).then(
        () => true,
        (error: unknown) => {
          toastError(wordsOf(error, 'sale.pos.customerLoadFailed'));
          if (heard === answer) heard = before;
          showing = Promise.resolve(true);
          return false;
        },
      );
    return showing;
  }

  /** Reads now who the check is for, without waiting for the live answer; `false` when it could not be read. */
  async function readCustomer(): Promise<boolean> {
    if (!options.orderId.value || !followsCustomer.value) return true;
    try {
      return await onLinked(await linkOf.run({ order_id: options.orderId.value }));
    } catch (error) {
      toastError(wordsOf(error, 'sale.pos.customerLoadFailed'));
      return false;
    }
  }

  /** No customer and nothing read back: the till starts afresh. */
  function clear(): void {
    customer.value = null;
    customerRead.value = null;
  }

  return { customer, customerRead, followsCustomer, linkCustomer, linked: () => linking, onCustomer, loadCustomer, readCustomer, onLinked, clear };
}
