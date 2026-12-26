// What the charge sheet still says of the server's last refusal, as a form does (useRefusal): its notice goes as soon as
// the person changes something it may be about, so it never asks for what was already done — the way to pay (SALE-F08),
// a line's voucher spent or undone or a line split (SALE-F27), or the check's customer, the voucher's owner or not;
// «the check changed» stays while the new customer and her details come, since she may be what changed.
// What it says on a field of the recipient stays under that field until the field is edited (SALE-F04).
import { useRefusal } from '@erplora/ui/components';
import { computed, type MaybeRefOrGetter, watch, type WatchSource } from 'vue';

import type { CheckoutFailure } from './useCheckout';

const RECIPIENT_FIELDS = ['customer_tax_id', 'customer_id_type'];

export interface ChargeRefusalSources {
  /** How the sale is paid: the method chosen and the legs of a split. */
  payments: WatchSource[];
  /** The recipient as typed. */
  recipient: () => unknown;
  /** The check's customer. */
  customer: () => string | null;
  /** Where the sheet is painted: a new refusal comes into view there. */
  inView?: MaybeRefOrGetter<Element | null | undefined>;
}

export function useChargeRefusal(failure: () => CheckoutFailure | null, sources: ChargeRefusalSources) {
  const refused = () => {
    const current = failure();
    return current?.kind === 'refused' ? current : null;
  };
  const said = useRefusal(refused, { inView: sources.inView });
  watch(sources.payments, () => said.changed('payments'));
  const checkChanged = () => refused()?.code === 'sale.order_changed';
  watch(sources.customer, () => checkChanged() || said.changed());
  watch(
    () => JSON.stringify(sources.recipient()),
    () => checkChanged() || RECIPIENT_FIELDS.forEach((field) => said.changed(field)),
  );
  return {
    /** What the foot says: a refusal until something it may be about changes; a charge not made or unknown, always. */
    shown: computed(() => (refused() && !said.showsError.value ? null : failure())),
    recipientErrors: computed(() => {
      const { customer_tax_id: taxId, customer_id_type: idType } = said.fieldErrors.value;
      return taxId || idType ? { taxId, idType } : undefined;
    }),
    /** The sheet wrote on the check's lines: a voucher spent or undone, a line split. */
    linesChanged: () => said.changed(),
  };
}
