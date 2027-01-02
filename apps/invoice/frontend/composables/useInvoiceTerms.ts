// What a manual invoice says besides its lines and notes, the same in «New manual invoice» (INVOICE-F03) and in «Convert
// into invoice» (INVOICE-F35): the series (picked by the select), the date (today on the business's clock unless an
// earlier day is chosen), the due date, the payment details (the business's, followed live and left to the server until
// the person changes them: INVOICE-F27), the recipient and, except on a ticket, the IRPF withholding.
import { useLive } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import { useBusinessZone, useWallNow } from '../../../../base/frontend/lib/zone';
import type { InvoiceCreateIn, InvoiceRowOut } from '../../../../frontend/generated/operation-types/invoice';
import { type Recipient, recipientComplete, recipientFrom, recipientPayload } from '../lib/recipient';

export type InvoiceTerms = ReturnType<typeof useInvoiceTerms>;

/** The series the select picks, and the one the window opened with: the first one picked, if it had none. */
function useSeries() {
  const seriesCode = shallowRef('');
  const invoiceType = shallowRef<InvoiceRowOut['invoice_type'] | undefined>(undefined);
  const openedSeries = shallowRef('');
  watch(seriesCode, (code) => {
    if (!openedSeries.value) openedSeries.value = code;
  });
  return { seriesCode, invoiceType, openedSeries };
}

/** The payment details: the business's while the person typed none (`null`), which the server puts itself. */
function usePaymentDetails() {
  const issuer = useLive('invoice.issuer.get', () => ({}));
  const typedMethod = shallowRef<string | null>(null);
  const typedIban = shallowRef<string | null>(null);
  const business = () => [issuer.data.value?.payment_method ?? '', issuer.data.value?.payment_iban ?? ''];
  return {
    paymentMethod: computed({ get: () => typedMethod.value ?? business()[0], set: (value: string) => (typedMethod.value = value) }),
    paymentIban: computed({ get: () => typedIban.value ?? business()[1], set: (value: string) => (typedIban.value = value) }),
    business,
    resetPayment: () => {
      typedMethod.value = null;
      typedIban.value = null;
    },
    paymentPayload: () => ({
      ...(typedMethod.value === null ? {} : { payment_method: typedMethod.value.trim() }),
      ...(typedIban.value === null ? {} : { payment_iban: typedIban.value.trim() }),
    }),
  };
}

/** The date (today on the business's clock until an earlier day is chosen: none is today, also once the day changes with
 *  the sheet open, as the server dates it) and the due date. */
function useDates() {
  const zone = useBusinessZone();
  const { today } = useWallNow(() => zone.value);
  const issueDate = shallowRef('');
  const dueDate = shallowRef('');
  const resetDates = () => {
    [issueDate.value, dueDate.value] = ['', ''];
  };
  return { today, issueDate, dueDate, resetDates };
}

/** The recipient, and the one the window opened with. */
function useRecipient() {
  const recipient = shallowRef<Recipient>(recipientFrom(null));
  const start = shallowRef<Recipient>(recipient.value);
  const resetRecipient = (atStart: Recipient) => {
    recipient.value = atStart;
    start.value = atStart;
  };
  /** A recipient known only after the window opened: taken while nobody wrote over the one it opened with. */
  const startWith = (known: Recipient) => {
    if (recipient.value === start.value) recipient.value = known;
    start.value = known;
  };
  return { recipient, start, resetRecipient, startWith };
}

export function useInvoiceTerms() {
  const { seriesCode, invoiceType, openedSeries } = useSeries();
  const { paymentMethod, paymentIban, business, resetPayment, paymentPayload } = usePaymentDetails();
  const { today, issueDate, dueDate, resetDates } = useDates();
  const { recipient, start, resetRecipient, startWith } = useRecipient();
  const withholding = shallowRef<NonNullable<InvoiceCreateIn['withholding_rate']> | null>(null);
  /** An invoice (F1) names its recipient whole and may be withheld; a ticket (F2) may name nobody and never is. */
  const full = computed(() => invoiceType.value !== 'F2');

  function reset(recipientAtStart: Recipient = recipientFrom(null)): void {
    resetRecipient(recipientAtStart);
    resetDates();
    resetPayment();
    withholding.value = null;
    seriesCode.value = openedSeries.value || seriesCode.value;
    openedSeries.value = seriesCode.value;
  }

  /** The terms as the commands take them: what nobody chose is left to the server. */
  const payload = (): Omit<InvoiceCreateIn, 'attempt_key' | 'customer_contact' | 'template_id' | 'notes' | 'lines' | 'blocks'> => ({
    ...(seriesCode.value ? { series_code: seriesCode.value } : {}),
    ...(issueDate.value ? { issue_date: issueDate.value } : {}),
    ...(dueDate.value ? { due_date: dueDate.value } : {}),
    ...recipientPayload(recipient.value),
    ...(full.value && withholding.value ? { withholding_rate: withholding.value } : {}),
    ...paymentPayload(),
  });

  return {
    seriesCode,
    invoiceType,
    recipient,
    today,
    issueDate,
    dueDate,
    withholding,
    paymentMethod,
    paymentIban,
    full,
    ready: computed(() => !full.value || recipientComplete(recipient.value)),
    reset,
    startWith,
    opened: () => ({ series: openedSeries.value, issueDate: '', dueDate: '', recipient: start.value, withholding: null, payment: business() }),
    written: () => ({
      series: seriesCode.value,
      issueDate: issueDate.value,
      dueDate: dueDate.value,
      recipient: recipient.value,
      withholding: withholding.value,
      payment: [paymentMethod.value, paymentIban.value],
    }),
    payload,
  };
}
