// The figures of a sheet while it is written, as the server will compute them on saving: each item's base (its quantity
// times its price, rounded half up), the tax of each rate closed once over the sum of its bases, the totals, and each
// section's subtotal, the sum of the bases of its items down to the next section. Only what can be read counts: an item
// still being typed, a section and a note add nothing.
import type { DraftLine } from '../components/lines';
import { centsFromAmount, type Money } from './format';

export interface RateFigures {
  /** The rate as a plain number («21», «5.5»). */
  rate: string;
  base: number;
  tax: number;
}

export interface SheetFigures {
  base: number;
  tax: number;
  total: number;
  rates: RateFigures[];
  /** Each readable item's base, by its uid. */
  bases: Map<number, number>;
  /** Each section's subtotal, by its uid. */
  subtotals: Map<number, number>;
}

/** A quantity and a rate as the sheet reads them: up to three and two decimals, with a dot or a comma. */
export const QUANTITY = /^\d+(?:[.,]\d{1,3})?$/;
export const RATE = /^\d+(?:[.,]\d{1,2})?$/;

/** A decimal as typed, in units of 10^-`places`, or `undefined` when it is not one. */
function scaled(text: string, pattern: RegExp, places: number): number | undefined {
  const trimmed = text.trim();
  if (!pattern.test(trimmed)) return undefined;
  const [whole, fraction = ''] = trimmed.replace(',', '.').split('.');
  return Number(whole) * 10 ** places + Number(fraction.padEnd(places, '0'));
}

/** `numerator / denominator` rounded half up, both positive integers. */
const halfUp = (numerator: number, denominator: number): number => Math.floor((2 * numerator + denominator) / (2 * denominator));

/** A rate as typed («21», «5,5»), in hundredths of a percent, or `undefined` when it is not one. */
export const rateOf = (text: string): number | undefined => scaled(text, RATE, 2);

/** The tax of `base` cents at `rate` hundredths of a percent, rounded half up as the server closes it. */
export const taxAt = (base: number, rate: number): number => halfUp(base * rate, 10000);

function itemBase(line: DraftLine, money: Money): { base: number; rate: number } | undefined {
  const thousandths = scaled(line.quantity, QUANTITY, 3);
  const cents = centsFromAmount(line.price, money);
  const rate = rateOf(line.taxRate);
  if (thousandths === undefined || cents === undefined || rate === undefined) return undefined;
  return { base: halfUp(thousandths * cents, 1000), rate };
}

export function sheetFigures(lines: readonly DraftLine[], money: Money | undefined): SheetFigures {
  const bases = new Map<number, number>();
  const subtotals = new Map<number, number>();
  const byRate = new Map<number, number>();
  let section: number | null = null;
  for (const line of lines) {
    if (line.kind === 'section') {
      section = line.uid;
      subtotals.set(line.uid, 0);
    }
    const read = line.kind === 'item' && money ? itemBase(line, money) : undefined;
    if (!read) continue;
    bases.set(line.uid, read.base);
    byRate.set(read.rate, (byRate.get(read.rate) ?? 0) + read.base);
    if (section !== null) subtotals.set(section, (subtotals.get(section) ?? 0) + read.base);
  }
  const rates = [...byRate].map(([rate, base]) => ({ rate: String(rate / 100), base, tax: taxAt(base, rate) }));
  const base = rates.reduce((sum, entry) => sum + entry.base, 0);
  const tax = rates.reduce((sum, entry) => sum + entry.tax, 0);
  return { base, tax, total: base + tax, rates, bases, subtotals };
}
