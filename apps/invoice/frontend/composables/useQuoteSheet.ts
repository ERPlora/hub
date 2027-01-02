// A quote's sheet (INVOICE-F36): a new one written from scratch, or a saved one followed live, opened as it is with its
// customer card's tax details. It is written while a draft or pending, by whoever makes quotes; what the server says
// later never overwrites what was typed. Its figures are the sheet's own, computed while typing; its logo and its colour,
// its template's (`useSheetTemplates`, INVOICE-F39), whose texts a new one starts with; what the assistant proposes on it,
// waiting for the person (`useSheetProposals`, INVOICE-F40), its customer looked up in Customers (INVOICE-F41).
import { onPageReturn, useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { useBusinessZone, useWallNow } from '../../../../base/frontend/lib/zone';
import { takeSavedQuote } from '../lib/savedQuote';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import { useCustomerMatch } from './useCustomerMatch';
import { type QuoteDraft, useQuoteDraft } from './useQuoteDraft';
import { useQuoteSheetActions } from './useQuoteSheetActions';
import { useSheetBlocks } from './useSheetBlocks';
import { useSheetPaper } from './useSheetPaper';
import { useSheetProposals } from './useSheetProposals';
import { useSheetTemplates } from './useSheetTemplates';
import { useLocale, useT } from './useT';
import type { Written } from './useWritten';

const WRITABLE = new Set(['draft', 'pending']);

/** The tax ID and the address of the card a quote is linked to, read once it opens. */
function useQuoteCard(draft: QuoteDraft) {
  const locale = useLocale();
  const session = useSession();
  const client = useLiveClient();
  return async (doc: QuoteOut): Promise<void> => {
    if (!doc.customer_id || !session.can('customer.view')) return;
    try {
      const card = await client.api.call('customer.customer.detail', { id: doc.customer_id });
      if (draft.card.value?.customer_id === card.id) draft.card.value = snapshotOf(card, locale.value);
    } catch {
      // The quote keeps the customer's name: without the card, its tax details are simply not shown.
    }
  };
}

export function useQuoteSheet(id: () => string | undefined) {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const zone = useBusinessZone();
  const canAdd = computed(() => session.can('invoice.add_quote'));
  const live = id() ? useLive('invoice.quote.get', () => ({ quote_id: id() as string })) : null;
  const justMade = takeSavedQuote(id());
  const quote = computed<QuoteOut | null>(() => live?.data.value ?? justMade?.quote ?? null);
  const editable = computed(() => canAdd.value && (!quote.value || WRITABLE.has(quote.value.status)));
  const { today } = useWallNow(() => zone.value);
  const draft = useQuoteDraft({ editable: () => editable.value, today: () => today.value });
  const readCard = useQuoteCard(draft);
  const { issuer, brand, logo, figures, rateLabel } = useSheetPaper(draft.lines);
  const actions = useQuoteSheetActions(draft, quote, () => editable.value);
  const payment = () => {
    const details = issuer.value;
    if (!details) return '';
    const iban = details.payment_iban ? t('invoice.sheet.blocks.transfer', { iban: details.payment_iban }) : '';
    return [details.payment_method, iban].filter(Boolean).join('\n');
  };
  const sheet = useSheetBlocks({ blocks: draft.blocks, noteShown: draft.noteShown, notes: draft.notes }, { t, payment });
  const customer = { find: useCustomerMatch().find, take: draft.takeCustomer };
  const proposals = useSheetProposals({ lines: draft.lines, blocks: draft.blocks, customer }, { t, locale: () => locale.value, document: 'quote', payment });

  if (!id()) draft.load(null);
  const templates = useSheetTemplates(draft, { fresh: !id(), own: () => quote.value?.template?.id, logo });

  const ready = computed(() => (id() ? !!quote.value : templates.ready.value));

  function open(doc: QuoteOut, typed?: Written): void {
    draft.load(doc, typed);
    void readCard(doc);
  }

  watch(
    quote,
    (doc, before) => {
      if (doc && !(before && draft.dirty.value)) open(doc, before ? [] : justMade?.written());
    },
    { immediate: true },
  );

  // Ionic keeps the page of a sheet left for another screen, and opening the sheet again shows that same one.
  onPageReturn(() => {
    actions.forget();
    proposals.clear();
    if (quote.value) open(quote.value);
    else draft.load(null);
    templates.again();
  });

  return { quote, live, issuer, draft, actions, sheet, proposals, templates, ready, editable, figures, rateLabel, zone, today, brand };
}
