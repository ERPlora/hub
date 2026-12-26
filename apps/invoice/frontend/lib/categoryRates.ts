// The rate and the equivalence surcharge each tax category gives an item on its document's date, as the server prices it
// (INVOICE-F47), put on the rows of a sheet so the total it shows is the one that is saved.
import type { DraftLine } from '../components/lines';
import type { CategoryRateOut, CategoryRatesOut } from '../operations/categoryRates';
import type { QuoteOut } from '../operations/quotes';
import { moneyOf, typedRate } from './format';
import { draftLinesOf } from './quote';
import { sheetFigures } from './sheetFigures';

/** What each tax category gives, by its key. */
export type CategoryRates = ReadonlyMap<string, CategoryRateOut>;

export const ratesBy = (answer: CategoryRatesOut | undefined): CategoryRates => new Map(answer?.rates.map((rate) => [rate.tax_category_key, rate]));

/** `line` at the rate of its tax category; as it is, one typed by hand or whose category has no rule that day. */
function atRate(line: DraftLine, rates: CategoryRates, locale: string): DraftLine {
  const found = rates.get(line.taxCategoryKey ?? '');
  if (!found || found.tax_rate === null) return line;
  const taxRate = typedRate(found.tax_rate, locale);
  const surchargeRate = Number(found.surcharge_rate) > 0 ? found.surcharge_rate : undefined;
  return taxRate === line.taxRate && surchargeRate === line.surchargeRate ? line : { ...line, taxRate, surchargeRate };
}

/** `lines` at the rates of their tax categories; the same array while none changes. */
export function atCategoryRates(lines: DraftLine[], rates: CategoryRates, locale: string): DraftLine[] {
  const now = lines.map((line) => atRate(line, rates, locale));
  return now.some((line, index) => line !== lines[index]) ? now : lines;
}

/** Whether saving `quote` again as it is would tax it another way: another rate, or a surcharge put or taken since. */
export function taxDiffers(quote: QuoteOut, rates: CategoryRates, locale: string): boolean {
  if (!quote.lines.some((line) => rates.get(line.tax_category_key)?.tax_rate)) return false;
  const kept = draftLinesOf(quote.lines, locale, moneyOf(quote));
  const now = atCategoryRates(kept, rates, locale);
  return now.some((line, index) => line.taxRate !== kept[index].taxRate) || sheetFigures(now, moneyOf(quote), locale).total !== quote.total_amount;
}
