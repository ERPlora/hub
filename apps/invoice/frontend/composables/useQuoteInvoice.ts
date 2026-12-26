// The accepted or partially invoiced quote a manual invoice's sheet is written from (INVOICE-F35). Read once, it fills the
// sheet: its customer (with the tax details of their card, for whoever reads the cards), «Attention of», what is left to
// invoice of its rows, its blocks and its footnote; what the server says of it later never overwrites the sheet. Issuing
// it converts the quote with the whole sheet as it was written.
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { taxChangedSince } from '../lib/quoteInvoice';
import { recipientFrom } from '../lib/recipient';
import type { InvoiceCreateIn } from '../operations/invoices';
import type { QuoteOut } from '../operations/quotes';
import type { InvoiceDraft } from './useInvoiceDraft';
import { useLocale, useT } from './useT';

export function useQuoteInvoice(id: string, draft: InvoiceDraft) {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const client = useLiveClient();
  const live = useLive('invoice.quote.get', () => ({ quote_id: id }));
  const command = useCommand('invoice.quote.convert');
  /** The quote as the sheet opened with it. */
  const quote = shallowRef<QuoteOut | null>(null);

  async function readCard(doc: QuoteOut): Promise<void> {
    if (!doc.customer_id || !session.can('customer.view')) return;
    try {
      const card = await client.api.call('customer.customer.detail', { id: doc.customer_id });
      draft.terms.startWith({ ...recipientFrom(snapshotOf(card, locale.value)), name: doc.customer_name });
    } catch {
      toastError(t('invoice.quotes.convert.cardFailed'));
    }
  }

  watch(
    [live.data, live.status, quote],
    ([doc, status]) => {
      if (!doc || quote.value || status === 'loading') return;
      quote.value = doc;
      draft.load(doc);
      void readCard(doc);
    },
    { immediate: true },
  );

  /** An item takes another rate on the invoice's date than the quote's: the sheet shows the invoice's. */
  const taxChanged = computed(() => !!quote.value && taxChangedSince(quote.value.lines, draft.lines.rates.value));

  const loadError = computed(() => {
    const error = live.error.value;
    if (!error || quote.value) return null;
    const notFound = error.code === 'invoice.quote_not_found' || error.code === 'not_found';
    return notFound ? t('invoice.quotes.detail.notFound') : t('invoice.quotes.detail.loadError');
  });

  /** Converts the quote with `body`, the sheet's; the card always travels: empty, the invoice goes to no card. */
  async function convert(body: InvoiceCreateIn): Promise<{ id: string; number: string }> {
    const converted = await command.run({ quote_id: id, ...body, customer_id: draft.terms.recipient.value.customerId ?? '' });
    const made = converted.invoices.at(-1);
    if (!made) throw new Error('The converted quote names no invoice.');
    return made;
  }

  /** The sheet, left and opened again, starts from the quote as it is now. */
  function again(): void {
    quote.value = null;
  }

  return { quote, taxChanged, loadError, convert, again };
}
