// The customer other devices put on the check of the till or take off it (CUSTOMER-F19, TABLE-F32): heard live, or read at
// once when a charge was refused because the check changed.
import { type OutputOf, useCommand } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import type { Ref } from 'vue';

import type { CustomerSnapshot } from '../../../../customer/frontend/components/CustomerSearch.vue';
import { useWordsOf } from './useWordsOf';

type Linked = OutputOf<'customer.order.customer'>;

export interface FollowedCustomerOptions {
  /** The check on the till; `null` with none. */
  orderId: Readonly<Ref<string | null>>;
  /** The customer the till shows. */
  customer: Ref<CustomerSnapshot | null>;
  /** There is a check and the person may read customers. */
  follows: Readonly<Ref<boolean>>;
  /** Shows a card on the till while its check is still there. */
  showCard: (orderId: string, customerId: string) => Promise<void>;
}

/** The customer an answer about the check's link puts on the till (`null`: none), or `undefined` when it changes
 *  nothing. The first answer of a check is only where it starts: what the till shows then is its own choice or its
 *  read-back, and a link of its own may still be on its way. */
function changeOf(before: Linked | null, answer: Linked, shown: string | null): string | null | undefined {
  const now = answer.customer_id;
  if (before?.order_id !== answer.order_id || before.customer_id === now || now === shown) return undefined;
  return now;
}

export function useFollowedCustomer({ orderId, customer, follows, showCard }: FollowedCustomerOptions) {
  const wordsOf = useWordsOf();
  const linkOf = useCommand('customer.order.customer');
  /** The last answer, to tell a change made elsewhere from the first answer of a check. */
  let heard: Linked | null = null;
  /** The card being read for the last change: whether it could be shown. */
  let showing: Promise<boolean> = Promise.resolve(true);

  const notRead = (error: unknown): false => {
    toastError(wordsOf(error, 'sale.pos.customerLoadFailed'));
    return false;
  };

  /** An answer about the link of the check on the till; whether the till shows its customer. One whose card could not be
   *  read counts as not heard, so the next answer reads it again. */
  function onLinked(answer: Linked): Promise<boolean> {
    if (answer.order_id !== orderId.value) return showing;
    const before = heard;
    const now = changeOf(before, answer, customer.value?.customer_id ?? null);
    heard = answer;
    if (now === null) customer.value = null;
    if (!now) return showing;
    showing = showCard(answer.order_id, now).then(
      () => true,
      (error: unknown) => {
        if (heard === answer) heard = before;
        showing = Promise.resolve(true);
        return notRead(error);
      },
    );
    return showing;
  }

  /** Reads now who the check is for, without waiting for the live answer; `false` when it could not be read. */
  async function readCustomer(): Promise<boolean> {
    if (!orderId.value || !follows.value) return true;
    try {
      const answer = await linkOf.run({ order_id: orderId.value });
      if (heard?.order_id !== answer.order_id) heard = { ...answer, customer_id: customer.value?.customer_id ?? null };
      return await onLinked(answer);
    } catch (error) {
      return notRead(error);
    }
  }

  return { onLinked, readCustomer };
}
