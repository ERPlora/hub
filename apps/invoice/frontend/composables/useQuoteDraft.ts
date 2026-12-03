// What a quote's sheet holds while it is written (INVOICE-F36): its customer (a card of Customers fills the name; the
// name is what the quote keeps), «Attention of», its date and validity (none chosen: the server's today and 30 days),
// the rows of its table, its free blocks around the mark of the table and its footnote. It tells whether anything
// differs from what it opened with, what cannot be sent yet (each under its row or its block) and the command's body.
import { computed, type Ref, shallowRef, watch } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { DraftLine } from '../components/lines';
import { moneyOf } from '../lib/format';
import { draftLinesOf } from '../lib/quote';
import { blocksPayload, emptyBlockUids, type SheetBlock, sheetBlocksOf } from '../lib/sheetBlocks';
import type { QuoteCreateIn, QuoteOut } from '../operations/quotes';
import { useDocumentLines } from './useDocumentLines';
import { useLocale, useT } from './useT';

type Say = (key: string, params?: Record<string, unknown>) => string;

/** The card a quote is linked to, by the name the quote keeps, until the card itself is read. */
function linkedCard(quote: QuoteOut | null): CustomerSnapshot | null {
  if (!quote?.customer_id) return null;
  return { customer_id: quote.customer_id, customer_name: quote.customer_name, customer_tax_id: '', customer_address: '', customer_country: '' };
}

const itemReady = (line: DraftLine): boolean =>
  line.description.trim() !== '' && line.quantity.trim() !== '' && Number(line.quantity.replace(',', '.')) > 0 && line.price.trim() !== '' && line.taxRate.trim() !== '';

function rowProblem(line: DraftLine, t: Say): string | null {
  if (line.kind === 'section') return line.description.trim() ? null : t('invoice.sheet.problems.section');
  if (line.kind === 'note') return line.description.trim() ? null : t('invoice.sheet.problems.note');
  return itemReady(line) ? null : t('invoice.sheet.problems.item');
}

/** What cannot be sent yet, by where it is said: `customer_name`, `row-<uid>`, `block-<uid>` and `lines`. */
function sheetProblems(sheet: { customerName: string; lines: readonly DraftLine[]; blocks: readonly SheetBlock[] }, t: Say): Record<string, string> {
  const found: Record<string, string> = {};
  if (!sheet.customerName.trim()) found.customer_name = t('invoice.sheet.problems.customer');
  for (const line of sheet.lines) {
    const problem = rowProblem(line, t);
    if (problem) found[`row-${line.uid}`] = problem;
  }
  for (const uid of emptyBlockUids(sheet.blocks)) found[`block-${uid}`] = t('invoice.sheet.problems.block');
  if (!sheet.lines.some((line) => line.kind === 'item')) found.lines = t('invoice.sheet.problems.noItem');
  return found;
}

/** Whether `fields` and the rows differ from what they were at the last `take()`. An untouched row follows the
 *  territory's rate when it arrives (useDocumentLines): that is no change of the person's. */
function useChanges(fields: () => string, lines: Ref<DraftLine[]>, defaultRate: Ref<string>) {
  const openedFields = shallowRef(fields());
  const openedLines = shallowRef(JSON.stringify(lines.value));
  const dirty = computed(() => fields() !== openedFields.value || JSON.stringify(lines.value) !== openedLines.value);
  watch(defaultRate, (now, before) => {
    const kept = JSON.parse(openedLines.value) as DraftLine[];
    openedLines.value = JSON.stringify(kept.map((line) => (line.kind === 'item' && line.taxRate === before ? { ...line, taxRate: now } : line)));
  });
  const take = () => {
    openedFields.value = fields();
    openedLines.value = JSON.stringify(lines.value);
  };
  return { dirty, take };
}

export function useQuoteDraft() {
  const t = useT();
  const locale = useLocale();
  const lines = useDocumentLines();
  const card = shallowRef<CustomerSnapshot | null>(null);
  const [customerName, contact, date, validUntil, notes] = [shallowRef(''), shallowRef(''), shallowRef(''), shallowRef(''), shallowRef('')];
  const noteShown = shallowRef(false);
  const blocks = shallowRef<SheetBlock[]>(sheetBlocksOf([]));
  const fields = () =>
    JSON.stringify([card.value?.customer_id ?? null, customerName.value, contact.value, date.value, validUntil.value, noteShown.value && notes.value, blocks.value]);
  const { dirty, take } = useChanges(fields, lines.lines, lines.defaultRate);

  /** Starts again with `quote` as it is, or with a blank sheet. */
  function load(quote: QuoteOut | null): void {
    card.value = linkedCard(quote);
    customerName.value = quote?.customer_name ?? '';
    contact.value = quote?.customer_contact ?? '';
    date.value = quote?.date ?? '';
    validUntil.value = quote?.valid_until ?? '';
    notes.value = quote?.notes ?? '';
    noteShown.value = notes.value !== '';
    lines.reset(quote ? draftLinesOf(quote.lines, locale.value, moneyOf(quote)) : undefined);
    blocks.value = sheetBlocksOf(quote?.blocks ?? []);
    take();
  }

  /** A card chosen in Customers puts its name; none leaves the name as it is, unlinked. */
  function pick(picked: CustomerSnapshot | null): void {
    card.value = picked;
    if (picked) customerName.value = picked.customer_name;
  }

  const problems = () => sheetProblems({ customerName: customerName.value, lines: lines.lines.value, blocks: blocks.value }, t);

  /** The command's body (a change always sends its card: an empty one unlinks it); `null` while a price is no amount
   *  or the money is unknown (`lines.refused` says which). */
  function payload(change: boolean): QuoteCreateIn | null {
    const rows = lines.payload();
    if (!rows) return null;
    const cardId = card.value?.customer_id;
    return {
      ...(cardId || change ? { customer_id: cardId ?? '' } : {}),
      customer_name: customerName.value.trim(),
      customer_contact: contact.value.trim(),
      ...(date.value ? { date: date.value } : {}),
      ...(validUntil.value ? { valid_until: validUntil.value } : {}),
      notes: noteShown.value ? notes.value.trim() : '',
      blocks: blocksPayload(blocks.value),
      lines: rows,
    };
  }

  return { lines, card, customerName, contact, date, validUntil, notes, noteShown, blocks, dirty, load, pick, problems, payload };
}

export type QuoteDraft = ReturnType<typeof useQuoteDraft>;
