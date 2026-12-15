// Numbers and days of the invoice screens: the server keeps money in signed cents, quantities and rates as
// decimal strings and days as `YYYY-MM-DD`; a person reads them in the page's language and types amounts.
// Until `@erplora/ui/components/format` has money and number formatters (UI-REQUESTS.md), this is the one
// place the app turns them into text (`Intl`) and the price of a line into cents (the «Total» filter is read by the
// platform, as every amount filter of the Hub: `filterCents`, hub#1196). Money is in the invoice's own currency (the
// business's when it was issued), with the decimals the server counts it in (`currency_decimals`; the browser's
// Intl gives the forint none): without one, an amount is a dash, never the euro by default nor guessed decimals. A quantity is
// written with the platform's `formatQuantity` («2.000» → «2», «1500.000» → «1.500»), as every screen writes it.
import { quantityWithUnit } from '@erplora/ui/components';

import type { Money } from '../../../../base/frontend/lib/money';
import { formatMoney as writeMoney, perUnitPrice } from '../../../../base/frontend/lib/money';

export type { Money };
export { amountFilterErrors, filterCents, useBusinessMoney } from '../../../../base/frontend/lib/money';
export { formatQuantity } from '@erplora/ui/components';

const FALLBACK_LOCALE = 'en';
const NO_MONEY_DECIMALS = 2;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();

function cached<T extends Intl.NumberFormat | Intl.DateTimeFormat>(id: string, make: () => T): T {
  let found = cache.get(id) as T | undefined;
  if (!found) {
    found = make();
    cache.set(id, found);
  }
  return found;
}

function numberFormat(locale: string, key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  return cached(`n|${locale}|${key}`, () => {
    try {
      return new Intl.NumberFormat(locale, options);
    } catch (error) {
      if (!(error instanceof RangeError) || locale === FALLBACK_LOCALE) throw error;
      return numberFormat(FALLBACK_LOCALE, key, options);
    }
  });
}

const missing = (value: unknown) => value === null || value === undefined || value === '' || Number.isNaN(Number(value));

/** The money of an invoice: its currency and the decimals the server counts it in. */
export const moneyOf = (invoice: { currency: string; currency_decimals: number }): Money => ({
  currency: invoice.currency,
  decimals: invoice.currency_decimals,
});

/** `money`'s currency from `min` to `max` decimals, grouped, with the symbol a till there writes («zł», «€»); a
 *  figure without a symbol while there is no money. */
function moneyFormat(locale: string, money: Money | undefined, min: number, max: number): Intl.NumberFormat {
  const digits = { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' as const };
  const options: Intl.NumberFormatOptions = money ? { style: 'currency', currency: money.currency, currencyDisplay: 'narrowSymbol', ...digits } : digits;
  return numberFormat(locale, `money-${money?.currency ?? ''}-${min}-${max}`, options);
}

// Grouped always: Spanish CLDR waits for five digits (minimumGroupingDigits 2) and would paint «1234,56 €»
// here beside «1.234,56 €» in the other screens.
/** `cents` (minor units) as `money` in `locale` («€1,234.56», «1.234,56 €», «zł 121.00», «¥12,100»); nothing to
 *  show is «—». */
export function formatMoney(cents: number | null | undefined, locale: string, money?: Money): string {
  if (missing(cents)) return '—';
  try {
    return writeMoney(cents as number, locale, money);
  } catch (error) {
    if (!(error instanceof RangeError) || locale === FALLBACK_LOCALE) throw error;
    return writeMoney(cents as number, FALLBACK_LOCALE, money);
  }
}

/** A unit price in cents with two decimals («82.64» → «€0.8264»): the decimals of `money`, up to two more when
 *  the price without VAT has them (RD 1619/2012 art. 6.1.f), thousands grouped as `formatMoney`'s; nothing to
 *  show is «—». */
export function formatUnitPrice(cents: string | number | null | undefined, locale: string, money?: Money): string {
  if (missing(cents)) return '—';
  const decimals = money?.decimals ?? NO_MONEY_DECIMALS;
  return moneyFormat(locale, money, decimals, decimals + 2).format(Number(cents) / 10 ** decimals);
}

/** What a document's line says of how much and at what price: a quote's line, or an invoice's of units, has no unit. */
interface MeasuredLine {
  quantity: string;
  unit?: string;
  unit_price: string;
}

/** A line's quantity with the unit it is counted in («0,25 kg»; «2» for units). */
export function lineQuantity(line: MeasuredLine, locale: string): string {
  return quantityWithUnit(line.quantity, line.unit ?? '', locale);
}

/** A line's price WITHOUT VAT, per the unit its quantity is counted in («29,08 € / kg»; «10,00 €» for units). */
export function linePrice(line: MeasuredLine, locale: string, money?: Money): string {
  return perUnitPrice(formatUnitPrice(line.unit_price, locale, money), { price_quantity: 1, pricing_unit: line.unit ?? '' }, locale);
}

/** A rate («21.00» → «21%», «5.20» → «5,2 %»); nothing to show is «—». */
export function formatPercent(value: string | number | null | undefined, locale: string): string {
  if (missing(value)) return '—';
  return numberFormat(locale, 'percent', { style: 'percent', maximumFractionDigits: 2 }).format(Number(value) / 100);
}

/** A rate of the server as a person types it («7.00» → «7», «9.50» → «9,5» in Spanish); none is blank. */
export function typedRate(value: string | null, locale: string): string {
  if (missing(value)) return '';
  return numberFormat(locale, 'typed-rate', { maximumFractionDigits: 2, useGrouping: false }).format(Number(value));
}

/** A calendar day («2026-09-29» → «29/9/2026» in Spanish), built from its parts and formatted in UTC so no
 *  clock moves it to the day before; not a day is shown as it came, nothing is «—». */
export function formatDate(value: string | null | undefined, locale: string): string {
  if (!value) return '—';
  const parts = DAY.exec(value);
  if (!parts) return value;
  const day = new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])));
  const format = cached(`d|${locale}`, () => {
    try {
      return new Intl.DateTimeFormat(locale, { timeZone: 'UTC' });
    } catch {
      return new Intl.DateTimeFormat(FALLBACK_LOCALE, { timeZone: 'UTC' });
    }
  });
  return format.format(day);
}

const AMOUNT = /^(\d+)(?:[.,](\d+))?$/;
const THOUSANDS = /^\d{1,3}([.,])\d{3}(?:\1\d{3})*$/;

/** How `currency` may be written around an amount: its code, its symbol and its narrow symbol («PLN», «zł»). */
function currencyMarks(currency: string): string[] {
  const marks = (['code', 'symbol', 'narrowSymbol'] as const).map(
    (currencyDisplay) =>
      numberFormat(FALLBACK_LOCALE, `mark-${currency}-${currencyDisplay}`, { style: 'currency', currency, currencyDisplay })
        .formatToParts(1)
        .find((part) => part.type === 'currency')?.value ?? currency,
  );
  return [...new Set(marks)].sort((a, b) => b.length - a.length);
}

/** An amount as typed («12,5», «12.50 zł», 7) → minor units of `money`, with the decimals the server counts it in
 *  (none in yen, where a mark only groups thousands: «1.234»); its code or symbol around the figure is no part of
 *  it. Blank, negative or not an amount → `undefined`. While the money is unknown, two decimals and no symbol. */
export function centsFromAmount(value: string | number | null | undefined, money?: Money): number | undefined {
  if (value === null || value === undefined) return undefined;
  let text = String(value).replace(/[\s\u00a0\u202f]/g, '');
  for (const mark of money ? currencyMarks(money.currency) : []) {
    const upper = text.toUpperCase();
    if (upper.startsWith(mark.toUpperCase())) text = text.slice(mark.length);
    else if (upper.endsWith(mark.toUpperCase())) text = text.slice(0, -mark.length);
    else continue;
    break;
  }
  const decimals = money?.decimals ?? NO_MONEY_DECIMALS;
  if (decimals === 0 && THOUSANDS.test(text)) text = text.replace(/[.,]/g, '');
  const match = AMOUNT.exec(text);
  const fraction = match?.[2] ?? '';
  if (!match || fraction.length > decimals) return undefined;
  return Number(match[1]) * 10 ** decimals + Number(fraction.padEnd(decimals, '0') || '0');
}

/** The text with Intl's no-break spaces as plain ones (what a test or a search compares). */
export function plain(text: string): string {
  return text.replace(/[  ]/g, ' ');
}
