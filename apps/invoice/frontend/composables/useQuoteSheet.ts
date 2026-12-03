// A quote's sheet (INVOICE-F36): a new one written from scratch, or a saved one followed live, opened as it is with its
// customer card's tax details. It is written while a draft or pending, by whoever makes quotes; what the server says
// later never overwrites what was typed. Its figures are the sheet's own, computed while typing.
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import { rateHeader } from '../lib/invoice';
import { sheetFigures } from '../lib/sheetFigures';
import type { QuoteOut } from '../operations/quotes';
import { useQuoteDraft } from './useQuoteDraft';
import { useQuoteSheetActions } from './useQuoteSheetActions';
import { useSheetBlocks } from './useSheetBlocks';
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
  const quote = computed<QuoteOut | null>(() => live?.data.value ?? null);
  const issuer = session.can('invoice.view_invoice') ? useLive('invoice.issuer.get', () => ({})).data : shallowRef(undefined);
  const business = useLive('base.business.get', () => ({})).data;

  const draft = useQuoteDraft();
  const actions = useQuoteSheetActions(draft, quote);
  const payment = () => {
    const details = issuer.value;
    if (!details) return '';
    const iban = details.payment_iban ? t('invoice.sheet.blocks.transfer', { iban: details.payment_iban }) : '';
    return [details.payment_method, iban].filter(Boolean).join('\n');
  };
  const sheet = useSheetBlocks({ blocks: draft.blocks, noteShown: draft.noteShown, notes: draft.notes }, { t, payment });

  const ready = computed(() => !id() || !!quote.value);
  const editable = computed(() => canAdd.value && (!quote.value || WRITABLE.has(quote.value.status)));
  const figures = computed(() => sheetFigures(draft.lines.lines.value, draft.lines.money.value));
  const rateLabel = computed(() => rateHeader(draft.lines.tax.value ? [draft.lines.tax.value] : [], t));
  const today = computed(() => todayIn(zone.value));
  const brand = computed(() => issuer.value?.legal_name || business.value?.name || '');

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
      draft.load(doc);
      void readCard(doc);
    },
    { immediate: true },
  );
  if (!id()) draft.load(null);

  return { quote, live, issuer, draft, actions, sheet, ready, editable, figures, rateLabel, today, brand };
}
