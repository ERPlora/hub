// The VAT rate a quote's rows take now, which the server says of each one by the rule of its tax category: saving the
// quote again gives one, invoicing it today another. A sheet starts with the rate of what it makes, so the total it shows
// is the one that stays, and says so when it is not the quote's.
import type { QuoteLineOut } from '../operations/quotes';

type RateNow = 'current_tax_rate' | 'invoice_tax_rate';

export const atRateNow = (rate: RateNow) => (line: QuoteLineOut): QuoteLineOut => ({ ...line, tax_rate: line[rate] ?? line.tax_rate });

export const rateChanged = (lines: readonly QuoteLineOut[], rate: RateNow): boolean =>
  lines.some((line) => Number(atRateNow(rate)(line).tax_rate) !== Number(line.tax_rate));
