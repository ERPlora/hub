// What a quote's sheet holds while it is written (INVOICE-F36): its customer (a card of Customers fills the name; the
// name is what the quote keeps), «Attention of», its date and validity (none chosen: the server's today and 30 days),
// the rows of its table and its texts (`useSheetTexts`), a new one's from its template (INVOICE-F39). It tells whether
// anything differs from what it opened with, what cannot be sent yet (each under its row or its block) and the command's
// body.
import { computed, shallowRef } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { DraftLine } from '../components/lines';
import { taxDiffers } from '../lib/categoryRates';
import { moneyOf } from '../lib/format';
import { draftLinesOf } from '../lib/quote';
import type { SheetBlock } from '../lib/sheetBlocks';
import { rowsProblems } from '../lib/sheetProblems';
import { QUOTE_SHEET } from '../lib/sheetReads';
import type { QuoteCreateIn, QuoteOut } from '../operations/quotes';
import type { TemplateOut } from '../operations/templates';
import { useDocumentLines } from './useDocumentLines';
import { useChanges } from './useSheetChanges';
import type { TakenCustomer } from './useSheetProposals';
import { useSheetTexts } from './useSheetTexts';
import { useLocale, useT } from './useT';
import { useWritten, type Written } from './useWritten';

type Say = (key: string, params?: Record<string, unknown>) => string;

/** The card a quote is linked to, by the name the quote keeps, until the card itself is read. */
function linkedCard(quote: QuoteOut | null): CustomerSnapshot | null {
  if (!quote?.customer_id) return null;
  return { customer_id: quote.customer_id, customer_name: quote.customer_name, customer_tax_id: '', customer_address: '', customer_country: '' };
}

/** What cannot be sent yet: the rows and blocks (`rowsProblems`) and, by `customer_name`, a quote without customer. */
function sheetProblems(sheet: { customerName: string; lines: readonly DraftLine[]; blocks: readonly SheetBlock[] }, t: Say, locale: string): Record<string, string> {
  const found = rowsProblems(sheet, t, locale);
  return sheet.customerName.trim() ? found : { customer_name: t('invoice.sheet.problems.customer'), ...found };
}

/** Who the quote is for: a card of Customers fills the name, which is what the quote keeps, and «Attention of». */
function useQuoteCustomer() {
  const card = shallowRef<CustomerSnapshot | null>(null);
  const [customerName, contact] = [shallowRef(''), shallowRef('')];

  /** A card chosen in Customers puts its name; none leaves the name as it is, unlinked. */
  function pick(picked: CustomerSnapshot | null): void {
    card.value = picked;
    if (picked) customerName.value = picked.customer_name;
  }

  /** The customer the assistant proposed, accepted: their card with its name, or only a name, unlinked. */
  function takeCustomer(taken: TakenCustomer): void {
    card.value = taken.card;
    customerName.value = taken.card?.customer_name ?? taken.name;
    if (taken.attention) contact.value = taken.attention;
  }

  return { card, customerName, contact, pick, takeCustomer };
}

/** `editable`: whether it can still be changed; `today`: the business's, the date of a quote that has none. */
export function useQuoteDraft({ editable = () => true, today = () => '' }: { editable?: () => boolean; today?: () => string } = {}) {
  const t = useT();
  const locale = useLocale();
  const [date, validUntil] = [shallowRef(''), shallowRef('')];
  const lines = useDocumentLines(QUOTE_SHEET, () => (editable() ? date.value || today() : null));
  const { card, customerName, contact, pick, takeCustomer } = useQuoteCustomer();
  /** The quote on the sheet, as it is saved. */
  const kept = shallowRef<QuoteOut | null>(null);
  /** Saving it taxes an item another way than the quote was saved with: the sheet shows how. */
  const taxChanged = computed(() => !!kept.value && taxDiffers(kept.value, lines.rates.value, locale.value));
  const texts = useSheetTexts();
  const { templateId, notes, noteShown, blocks } = texts;
  const fields = () =>
    JSON.stringify([card.value?.customer_id ?? null, customerName.value, contact.value, date.value, validUntil.value, ...texts.written()]);
  const { dirty, take } = useChanges(fields, lines.lines, lines.defaultRate);

  const { written, writtenSince, write } = useWritten([[card, customerName], [contact], [date], [validUntil], [templateId], [notes, noteShown], [blocks], [lines.lines]]);

  /** Starts again with `quote` as it is, or with a blank sheet; what was `typed` since it was sent stays, not saved yet. */
  function load(quote: QuoteOut | null, typed: Written = []): void {
    // The card already read keeps its tax details: a save gives back only its id.
    if (!quote?.customer_id || card.value?.customer_id !== quote.customer_id) card.value = linkedCard(quote);
    customerName.value = quote?.customer_name ?? '';
    contact.value = quote?.customer_contact ?? '';
    date.value = quote?.date ?? '';
    validUntil.value = quote?.valid_until ?? '';
    kept.value = quote;
    lines.reset(quote ? draftLinesOf(quote.lines, locale.value, moneyOf(quote)) : undefined);
    texts.write(quote);
    take();
    write(typed);
  }

  /** What is on the sheet starts with the texts of `template`, or with none. */
  function start(template: TemplateOut | null): void {
    texts.write(template, template?.id);
    take();
  }

  const problems = () => sheetProblems({ customerName: customerName.value, lines: lines.lines.value, blocks: blocks.value }, t, locale.value);

  /** The command's body (a change always sends its card, an empty one unlinks it, and its validity, an empty one is 30
   *  days after its date); `null` while a price is no amount or the money is unknown (`lines.refused` says which). */
  function payload(change: boolean): QuoteCreateIn | null {
    const rows = lines.payload();
    if (!rows) return null;
    const cardId = card.value?.customer_id;
    return {
      ...(cardId || change ? { customer_id: cardId ?? '' } : {}),
      customer_name: customerName.value.trim(),
      customer_contact: contact.value.trim(),
      ...(date.value ? { date: date.value } : {}),
      ...(validUntil.value || change ? { valid_until: validUntil.value } : {}),
      ...texts.payload(),
      lines: rows,
    };
  }

  return { lines, card, customerName, contact, date, validUntil, templateId, notes, noteShown, blocks, texts, dirty, taxChanged, load, written, writtenSince, start, pick, takeCustomer, problems, payload };
}

export type QuoteDraft = ReturnType<typeof useQuoteDraft>;
