import { type Money, moneyFieldText, parseMoney } from '@erplora/ui/components';

import type { TaxLineDraft } from './expenseDraft';

/** The VAT of `base` at `rate` %, in minor units rounded half up; `null` while either is not a valid one. */
export function vatOf(base: string, rate: string, money?: Money): number | null {
  const read = parseMoney(base, { money });
  const percent = rate.trim() === '' ? Number.NaN : Number(rate);
  if (!read.ok || read.cents === null || !(percent >= 0 && percent <= 100)) return null;
  const hundredths = Math.round(percent * 100);
  return Math.floor((read.cents * hundredths + 5000) / 10000);
}

function amount(text: string, money?: Money): number | null {
  const read = parseMoney(text, { money });
  return read.ok ? read.cents : null;
}

/** How an amount is written back in its field. */
export interface AmountFormat {
  locale: string;
  money?: Money;
}

/** `line` with `change` applied. Its VAT follows its base and rate, as in any invoicing program, until the person (or
 *  the document) writes a different one. */
export function withChange(line: TaxLineDraft, change: Partial<TaxLineDraft>, { locale, money }: AmountFormat): TaxLineDraft {
  const changed = { ...line, ...change };
  if (change.tax !== undefined) return changed;
  const tax = amount(line.tax, money);
  if (tax !== null && tax !== vatOf(line.base, line.rate, money)) return changed;
  return { ...changed, tax: moneyFieldText(vatOf(changed.base, changed.rate, money), locale, money) };
}
