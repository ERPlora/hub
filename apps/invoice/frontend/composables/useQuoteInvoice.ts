// The accepted quote a manual invoice's sheet is written from (INVOICE-F35). Read once, it fills the sheet: its customer
// (with the tax details of their card, for whoever reads the cards), «Attention of», its rows, blocks and footnote; what
// the server says of it later never overwrites the sheet. Issuing it converts the quote: the invoice carries the quote's
// rows, footnote and «Attention of», and the sheet's terms, customer and blocks.
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { recipientFrom } from '../lib/recipient';
import { blocksPayload } from '../lib/sheetBlocks';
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
      draft.terms.startWith(recipientFrom(snapshotOf(card, locale.value)));
    } catch {
      toastError(t('invoice.quotes.convert.cardFailed'));
    }
  }

  watch(
    live.data,
    (doc) => {
      if (!doc || quote.value) return;
      quote.value = doc;
      draft.load(doc);
      void readCard(doc);
    },
    { immediate: true },
  );

  const loadError = computed(() => {
    const error = live.error.value;
    if (!error || quote.value) return null;
    const notFound = error.code === 'invoice.quote_not_found' || error.code === 'not_found';
    return notFound ? t('invoice.quotes.detail.notFound') : t('invoice.quotes.detail.loadError');
  });

  /** Converts the quote; the card always travels: empty, the invoice goes to no card. */
  async function convert(): Promise<{ id: string; number: string }> {
    const { terms } = draft;
    const body = { quote_id: id, ...terms.payload(), customer_id: terms.recipient.value.customerId ?? '', blocks: blocksPayload(draft.blocks.value) };
    const converted = await command.run(body);
    if (!converted.invoice) throw new Error('The converted quote names no invoice.');
    return converted.invoice;
  }

  return { quote, loadError, convert };
}
