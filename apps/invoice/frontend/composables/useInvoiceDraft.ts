// What a manual invoice's sheet holds while it is written (INVOICE-F03, F38): its terms (`useInvoiceTerms`: the series,
// the dates, the payment details, the recipient and the withholding), «Attention of», the rows of its table and its texts
// (`useSheetTexts`): blank, its template's (INVOICE-F39), or what is left to invoice of a quote (INVOICE-F35). Nothing is
// kept before it is issued: it tells whether anything differs from what it opened with, what it cannot be issued without
// (each where it is said) and the command's body.
import { computed, shallowRef } from 'vue';

import { moneyOf } from '../lib/format';
import { invoiceLinesOf } from '../lib/quoteInvoice';
import { recipientFrom, recipientProblems } from '../lib/recipient';
import { rowsProblems } from '../lib/sheetProblems';
import { INVOICE_SHEET } from '../lib/sheetReads';
import type { InvoiceCreateIn } from '../operations/invoices';
import type { QuoteOut } from '../operations/quotes';
import type { TemplateOut } from '../operations/templates';
import { useDocumentLines } from './useDocumentLines';
import { useInvoiceTerms } from './useInvoiceTerms';
import { useChanges } from './useSheetChanges';
import { useSheetTexts } from './useSheetTexts';
import { useLocale, useT } from './useT';

export function useInvoiceDraft() {
  const t = useT();
  const locale = useLocale();
  const terms = useInvoiceTerms();
  const lines = useDocumentLines(INVOICE_SHEET, () => terms.issueDate.value || terms.today.value);
  const contact = shallowRef('');
  const texts = useSheetTexts();
  const { templateId, notes, noteShown, blocks } = texts;
  const changes = useChanges(() => JSON.stringify([contact.value, ...texts.written()]), lines.lines, lines.defaultRate);
  const dirty = computed(() => changes.dirty.value || JSON.stringify(terms.written()) !== JSON.stringify(terms.opened()));

  /** Starts again with what `quote` says: its customer by name (and card), «Attention of», what is left to invoice of its
   *  rows, its blocks and its footnote. */
  function load(quote: QuoteOut): void {
    terms.reset({ ...recipientFrom(null), customerId: quote.customer_id, name: quote.customer_name });
    contact.value = quote.customer_contact;
    lines.reset(invoiceLinesOf(quote.lines, locale.value, moneyOf(quote)));
    texts.write(quote);
    changes.take();
  }

  /** Starts again blank. */
  function clear(): void {
    terms.reset();
    contact.value = '';
    lines.reset();
    texts.write(null);
    changes.take();
  }

  /** What is on the sheet starts with the texts of `template`, or with none. */
  function start(template: TemplateOut | null): void {
    texts.write(template, template?.id);
    changes.take();
  }

  /** What cannot be sent yet: the rows and the blocks, and an invoice's (F1) recipient, by the command's fields. */
  function problems(): Record<string, string> {
    const found = rowsProblems({ lines: lines.lines.value, blocks: blocks.value }, t, locale.value);
    return terms.full.value ? { ...recipientProblems(terms.recipient.value, t), ...found } : found;
  }

  /** The command's body; `null` while a price is no amount or the money is unknown (`lines.refused` says which). */
  function payload(): InvoiceCreateIn | null {
    const rows = lines.payload();
    if (!rows) return null;
    return {
      ...terms.payload(),
      customer_contact: contact.value.trim(),
      ...texts.payload(),
      lines: rows,
    };
  }

  return { lines, terms, contact, templateId, notes, noteShown, blocks, texts, dirty, load, clear, start, problems, payload };
}

export type InvoiceDraft = ReturnType<typeof useInvoiceDraft>;
