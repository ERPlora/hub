// A quote's sheet (INVOICE-F36): a new one written from scratch, or a saved one followed live, opened as it is with its
// customer card's tax details. It is written while a draft or pending, by whoever makes quotes; what the server says
// later never overwrites what was typed. Its figures are the sheet's own, computed while typing; its logo and its colour,
// its template's (`useSheetTemplates`, INVOICE-F39), whose texts a new one starts with; what the assistant proposes on it,
// waiting for the person (`useSheetProposals`, INVOICE-F40), its customer looked up in Customers (INVOICE-F41).
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import { takeSavedQuote } from '../lib/savedQuote';
import type { QuoteOut } from '../operations/quotes';
import { useCustomerMatch } from './useCustomerMatch';
import { useQuoteDraft } from './useQuoteDraft';
import { useQuoteSheetActions } from './useQuoteSheetActions';
import { useSheetBlocks } from './useSheetBlocks';
import { useSheetPaper } from './useSheetPaper';
import { useSheetProposals } from './useSheetProposals';
import { useSheetTemplates } from './useSheetTemplates';
import { useLocale, useT } from './useT';

const WRITABLE = new Set(['draft', 'pending']);

export function useQuoteSheet(id: () => string | undefined) {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const client = useLiveClient();
  const zone = useBusinessZone();
  const canAdd = computed(() => session.can('invoice.add_quote'));
  const live = id() ? useLive('invoice.quote.get', () => ({ quote_id: id() as string })) : null;
  const justMade = takeSavedQuote(id());
  const quote = computed<QuoteOut | null>(() => live?.data.value ?? justMade?.quote ?? null);
  const draft = useQuoteDraft();
  const { issuer, brand, logo, figures, rateLabel } = useSheetPaper(draft.lines);
  const actions = useQuoteSheetActions(draft, quote);
  const payment = () => {
    const details = issuer.value;
    if (!details) return '';
    const iban = details.payment_iban ? t('invoice.sheet.blocks.transfer', { iban: details.payment_iban }) : '';
    return [details.payment_method, iban].filter(Boolean).join('\n');
  };
  const sheet = useSheetBlocks({ blocks: draft.blocks, noteShown: draft.noteShown, notes: draft.notes }, { t, payment });
  const customer = { find: useCustomerMatch().find, take: draft.takeCustomer };
  const proposals = useSheetProposals({ lines: draft.lines, blocks: draft.blocks, customer }, { t, locale: () => locale.value, payment });

  if (!id()) draft.load(null);
  const templates = useSheetTemplates(draft, { fresh: !id(), own: () => quote.value?.template?.id, logo });

  const ready = computed(() => (id() ? !!quote.value : templates.ready.value));
  const editable = computed(() => canAdd.value && (!quote.value || WRITABLE.has(quote.value.status)));
  const today = computed(() => todayIn(zone.value));

  /** The tax ID and the address of the card the quote is linked to, read once it opens. */
  async function readCard(doc: QuoteOut): Promise<void> {
    if (!doc.customer_id || !session.can('customer.view')) return;
    try {
      const card = await client.api.call('customer.customer.detail', { id: doc.customer_id });
      if (draft.card.value?.customer_id === card.id) draft.card.value = snapshotOf(card, locale.value);
    } catch {
      // The quote keeps the customer's name: without the card, its tax details are simply not shown.
    }
  }

  watch(
    quote,
    (doc, before) => {
      if (!doc || (before && draft.dirty.value)) return;
      draft.load(doc, before ? [] : justMade?.written());
      void readCard(doc);
    },
    { immediate: true },
  );

  return { quote, live, issuer, draft, actions, sheet, proposals, templates, ready, editable, figures, rateLabel, zone, today, brand };
}
