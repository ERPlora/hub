// The business's currency for the Home's amounts, as this hub's `base.business.get` says it, never a call to
// erplora.com. One subscription serves the whole tab however many pieces ask (the SDK shares it). Until the business
// answers an amount is a dash, never euros by default nor guessed decimals.
import { type DataTableFilters, formatMoney as writeMoney, formatQuantity, type Money, moneyExamples, parseMoney } from '@erplora/ui/components';
import { type ApiError, useLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef, type Ref } from 'vue';

/** A business's currency (ISO 4217) and its decimals, as `base.business.get` says them. */
/** A currency and its minor unit's decimals: the shared one of `@erplora/ui/components`. */
export type { Money };

/** Minor units in `money`, in `locale`, its thousands grouped («1.234,50 €», «€22.50», «¥1,500»; «—» while it is
 *  unknown): the platform's way of writing an amount, for the screens whose amount is always a number. */
export const formatMoney: (cents: number, locale: string, money?: Money) => string = writeMoney;

/** What a product's price is for: how much of which unit (a kilo, a hundred grams, one unit); nothing for what is
 *  not a product (a service on a price list). */
export interface PricedPer {
  price_quantity: string | number | null;
  pricing_unit: string | null;
}

/** What a price is for when that is not one unit: «kg», «100 g», «100 ud»; nothing for a price of one unit. */
export function pricePer({ price_quantity, pricing_unit }: PricedPer, locale: string): string {
  if (!pricing_unit) return '';
  // Unlike a quantity of units («2»), a price for many says what it counts: «3,50 € / 100 ud».
  if (Number(price_quantity) !== 1) return `${formatQuantity(price_quantity, locale)} ${pricing_unit}`;
  return pricing_unit === 'ud' ? '' : pricing_unit;
}

/** What `formatMoney` writes while the business has not said its money. */
const NO_AMOUNT = '—';

/** A price as written (`money`) with what it is for when that is not one unit: «32,00 € / kg», «6,50 € / 100 g». A
 *  price for units, or the dash of a money not known yet, as written. */
export function perUnitPrice(money: string, priced: PricedPer, locale: string): string {
  const per = pricePer(priced, locale);
  return per && money !== NO_AMOUNT ? `${money} / ${per}` : money;
}

/** How an amount end of a table filter is read: `signed` takes a minus (a difference); any other end cannot be
 *  negative, like a price. */
export interface FilterAmountOptions {
  signed?: boolean;
}

/** Minor units of an amount end typed in a table filter, read like the money field (`parseMoney`) in `money`;
 *  nothing when it is empty or cannot be read, so that end does not filter (never «from 0»; hub#924). Every list
 *  reads its amount filter with it (hub#1196). */
export function filterCents(text: string | undefined, money?: Money, options: FilterAmountOptions = {}): number | undefined {
  if (!text) return undefined;
  const read = parseMoney(text, { money, signed: options.signed });
  return read.ok && read.cents !== null ? read.cents : undefined;
}

/** What a list says an amount end with: its translator and language, the business's money (unknown until it
 *  answers) and the ends that take a minus. */
export interface AmountFilterSay {
  t: (key: string, named?: Record<string, unknown>) => string;
  locale: string;
  money?: Money;
  signed?: readonly string[];
}

/** Why `typed` is no amount of `say`'s money, in the money field's own words (`MoneyInput`): not an amount, with its
 *  example in that money («12,50», «12» in yen), negative, or «1.000» that reads two ways, with both readings.
 *  `undefined` when it is one or is empty, and while the money is unknown, as the money field does not judge it. */
export function amountProblem(typed: string, say: Omit<AmountFilterSay, 'signed'> & FilterAmountOptions): string | undefined {
  const { money, t, locale, signed } = say;
  if (!money) return undefined;
  const read = parseMoney(typed, { money, signed });
  if (read.ok) return undefined;
  if (read.reason === 'not_amount') return t('base.money.filter.notAmount', { amount: moneyExamples(locale, money).amount });
  if (read.reason === 'negative') return t('base.money.filter.negative');
  const grouped = writeMoney(read.grouped, locale, money);
  return t('base.money.filter.ambiguous', { typed: typed.trim(), grouped, decimal: writeMoney(read.decimal, locale, money) });
}

/** What the table says under each of `ends` typed in `values` that is no amount of the business's money
 *  (`amountProblem`), so every list says it alike. */
export function amountFilterErrors(values: DataTableFilters, ends: readonly string[], say: AmountFilterSay): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const end of ends) {
    const problem = amountProblem(values[end] ?? '', { ...say, signed: say.signed?.includes(end) });
    if (problem) errors[end] = problem;
  }
  return errors;
}

export function useBusinessMoney(): ComputedRef<Money | undefined> {
  return useBusinessMoneyRead().money;
}

/** The read of the business's money as a window that waits for it needs it (hub#938): the money (unknown until the
 *  business answers), the read's `error` (an error frame of `base.business.get`, such as `base.hub_busy`; the money is
 *  kept if it was known) and `retry`, which reopens the tab's stream so the server answers again. `BusinessMoneyError`
 *  says it in the window; the money alone is `useBusinessMoney`. */
export interface BusinessMoneyRead {
  money: ComputedRef<Money | undefined>;
  error: Readonly<Ref<ApiError | null>>;
  retry: () => void;
}

export function useBusinessMoneyRead(): BusinessMoneyRead {
  const { data, error, refresh } = useLive('base.business.get', {});
  const money = computed(() => (data.value ? { currency: data.value.currency, decimals: data.value.currency_decimals } : undefined));
  return { money, error, retry: refresh };
}
