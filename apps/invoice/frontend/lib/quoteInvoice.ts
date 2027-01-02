// What the sheet of a quote's invoice starts with (INVOICE-F35): what is left to invoice of the quote, as the server
// leaves it when a conversion sends no rows (`quote_rows.py`): each item with the quantity its invoices have not taken,
// and a section with its notes while one of its items lacks something; a section with only text keeps coming. An item of
// the catalog starts with the rate its invoice takes today, which is the one issuing it applies.
import type { DraftLine } from '../components/lines';
import type { QuoteLineOut } from '../../../../frontend/generated/operation-types/invoice';
import type { CategoryRates } from './categoryRates';
import type { Money } from './format';
import { draftLinesOf } from './quote';

/** Thousandths, the quantity's own precision: subtracting them is exact. */
const thousandths = (quantity: string): number => Math.round(Number(quantity) * 1000);

const left = (line: QuoteLineOut): number => thousandths(line.quantity) - thousandths(line.invoiced_quantity);

/** Each section with the rows it heads, after the rows before the first one, which have none. */
function sectionsOf(lines: readonly QuoteLineOut[]): [QuoteLineOut | null, QuoteLineOut[]][] {
  const sections: [QuoteLineOut | null, QuoteLineOut[]][] = [[null, []]];
  for (const line of lines) {
    if (line.kind === 'section') sections.push([line, []]);
    else sections[sections.length - 1][1].push(line);
  }
  return sections;
}

function sectionLeft(section: QuoteLineOut | null, lines: QuoteLineOut[]): QuoteLineOut[] {
  const items = lines.filter((line) => line.kind === 'item');
  if (items.length && items.every((item) => left(item) <= 0)) return [];
  const rows = lines
    .filter((line) => line.kind !== 'item' || left(line) > 0)
    .map((line) => (line.kind === 'item' ? { ...line, quantity: String(left(line) / 1000) } : line));
  return section && rows.length ? [section, ...rows] : rows;
}

export function rowsToInvoice(lines: readonly QuoteLineOut[]): QuoteLineOut[] {
  return sectionsOf(lines).flatMap(([section, rows]) => sectionLeft(section, rows));
}

const atTodaysRate = (line: QuoteLineOut): QuoteLineOut => (line.invoice_tax_rate === null ? line : { ...line, tax_rate: line.invoice_tax_rate });

/** What is left of `lines` as the sheet keeps it, each item naming the quote's item it invoices. */
export function invoiceLinesOf(lines: readonly QuoteLineOut[], locale: string, money: Money): DraftLine[] {
  const rows = rowsToInvoice(lines);
  return draftLinesOf(rows.map(atTodaysRate), locale, money).map((line, index) => (line.kind === 'item' ? { ...line, source: rows[index].position } : line));
}

/** Whether an item left to invoice of `lines` takes another rate than the one its quote was accepted with: by `rates`, those
 *  of the invoice's date, or by today's until they are known. */
export function taxChangedSince(lines: readonly QuoteLineOut[], rates: CategoryRates = new Map()): boolean {
  return rowsToInvoice(lines).some((line) => {
    const now = rates.get(line.tax_category_key)?.tax_rate ?? line.invoice_tax_rate;
    return now !== null && Number(now) !== Number(line.tax_rate);
  });
}
