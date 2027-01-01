// The IRPF withholding on the invoice screens (INVOICE-F03, F17, F18): the rates a manual invoice offers, what its sheet
// withholds while it is written, and what an invoice says of its own, the same on its page and on the paper.
import type { InvoiceCreateIn, InvoiceOut } from '../../../../frontend/generated/operation-types/invoice';
import { formatPercent } from './format';

type Translate = (key: string, named?: Record<string, unknown>) => string;

export const WITHHOLDING_RATES: readonly NonNullable<InvoiceCreateIn['withholding_rate']>[] = [15, 7, 1, 19];

/** The cents withheld of `base` at `rate` %, rounded half up as the server rounds them; none without a rate. */
export function withheldOf(base: number, rate: NonNullable<InvoiceCreateIn['withholding_rate']> | null): number {
  return rate ? Math.floor((2 * base * rate + 100) / 200) : 0;
}

/** What is withheld, with its rate, as it is taken from the total; none when nothing is. */
export function withholdingOf(
  invoice: Pick<Pick<InvoiceOut, 'withholding_rate' | 'withholding_amount' | 'payable_amount'>, 'withholding_rate' | 'withholding_amount'>,
  t: Translate,
  locale: string,
): { label: string; amount: number } | null {
  if (!invoice.withholding_rate) return null;
  return {
    label: t('invoice.withholding.of', { rate: formatPercent(invoice.withholding_rate, locale) }),
    amount: 0 - invoice.withholding_amount,
  };
}
