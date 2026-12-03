// What a manual invoice's sheet holds while it is written (INVOICE-F03, F38): its terms (`useInvoiceTerms`: the series,
// the dates, the payment details, the recipient and the withholding), «Attention of», the rows of its table, its free
// blocks around the mark of the table and its footnote; blank, or what is left to invoice of a quote (INVOICE-F35).
// Nothing is kept before it is issued: it tells whether anything differs from what it opened with, what it cannot be
// issued without (each where it is said) and the command's body.
import { computed, shallowRef } from 'vue';

import { moneyOf } from '../lib/format';
import { invoiceLinesOf } from '../lib/quoteInvoice';
import { recipientFrom, recipientProblems } from '../lib/recipient';
import { blocksPayload, type SheetBlock, sheetBlocksOf } from '../lib/sheetBlocks';
import { rowsProblems } from '../lib/sheetProblems';
import type { InvoiceCreateIn } from '../operations/invoices';
import type { QuoteOut } from '../operations/quotes';
import { useDocumentLines } from './useDocumentLines';
import { useInvoiceTerms } from './useInvoiceTerms';
import { useChanges } from './useSheetChanges';
import { useLocale, useT } from './useT';

export function useInvoiceDraft() {
  const t = useT();
  const locale = useLocale();
  const lines = useDocumentLines();
  const terms = useInvoiceTerms();
  const [contact, notes] = [shallowRef(''), shallowRef('')];
  const noteShown = shallowRef(false);
  const blocks = shallowRef<SheetBlock[]>(sheetBlocksOf([]));
  const changes = useChanges(() => JSON.stringify([contact.value, noteShown.value && notes.value, blocks.value]), lines.lines, lines.defaultRate);
  const dirty = computed(() => changes.dirty.value || JSON.stringify(terms.written()) !== JSON.stringify(terms.opened()));

  /** Starts again with what `quote` says: its customer by name (and card), «Attention of», what is left to invoice of its
   *  rows, its blocks and its footnote. */
  function load(quote: QuoteOut): void {
    terms.reset({ ...recipientFrom(null), customerId: quote.customer_id, name: quote.customer_name });
    contact.value = quote.customer_contact;
    notes.value = quote.notes;
    noteShown.value = quote.notes !== '';
    lines.reset(invoiceLinesOf(quote.lines, locale.value, moneyOf(quote)));
    blocks.value = sheetBlocksOf(quote.blocks);
    changes.take();
  }

  /** What cannot be sent yet: the rows and the blocks, and an invoice's (F1) recipient, by the command's fields. */
  function problems(): Record<string, string> {
    const found = rowsProblems({ lines: lines.lines.value, blocks: blocks.value }, t);
    return terms.full.value ? { ...recipientProblems(terms.recipient.value, t), ...found } : found;
  }

  /** The command's body; `null` while a price is no amount or the money is unknown (`lines.refused` says which). */
  function payload(): InvoiceCreateIn | null {
    const rows = lines.payload();
    if (!rows) return null;
    return {
      ...terms.payload(),
      customer_contact: contact.value.trim(),
      notes: noteShown.value ? notes.value.trim() : '',
      blocks: blocksPayload(blocks.value),
      lines: rows,
    };
  }

  return { lines, terms, contact, notes, noteShown, blocks, dirty, load, problems, payload };
}

export type InvoiceDraft = ReturnType<typeof useInvoiceDraft>;
