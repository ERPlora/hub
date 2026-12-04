// What the sheet of a quote's invoice starts with (INVOICE-F35): what is left to invoice of the quote, as the server
// leaves it when a conversion sends no rows (`quote_rows.py`): each item with the quantity its invoices have not taken,
// a section only with a row it heads and every note, as Odoo proposes what is left of an order.
import type { DraftLine } from '../components/lines';
import type { QuoteLineOut } from '../operations/quotes';
import type { Money } from './format';
import { draftLinesOf } from './quote';

/** Thousandths, the quantity's own precision: subtracting them is exact. */
const thousandths = (quantity: string): number => Math.round(Number(quantity) * 1000);

export function rowsToInvoice(lines: readonly QuoteLineOut[]): QuoteLineOut[] {
  const rows: QuoteLineOut[] = [];
  let section: QuoteLineOut | null = null;
  for (const line of lines) {
    if (line.kind === 'section') {
      section = line;
      continue;
    }
    const left = thousandths(line.quantity) - thousandths(line.invoiced_quantity);
    if (line.kind === 'item' && left <= 0) continue;
    if (section) rows.push(section);
    section = null;
    rows.push(line.kind === 'item' ? { ...line, quantity: String(left / 1000) } : line);
  }
  return rows;
}

/** What is left of `lines` as the sheet keeps it, each item naming the quote's item it invoices. */
export function invoiceLinesOf(lines: readonly QuoteLineOut[], locale: string, money: Money): DraftLine[] {
  const rows = rowsToInvoice(lines);
  return draftLinesOf(rows, locale, money).map((line, index) => (line.kind === 'item' ? { ...line, source: rows[index].position } : line));
}
