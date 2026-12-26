// The figures of a sheet while it is written, as the server will compute them on saving: each item's base (its quantity
// times its price, rounded half up), the tax of each rate and its equivalence surcharge, each closed once over the sum
// of its bases, the totals, and each section's subtotal, the sum of the bases of its items down to the next section.
// Only what can be read counts: an item still being typed, a section and a note add nothing.
import type { DraftLine } from '../components/lines';
import { centsFromAmount, type Money } from './format';
import { readQuantity } from './quantity';

export interface RateFigures {
  /** The rate as a plain number («21», «5.5»). */
  rate: string;
  base: number;
  tax: number;
  /** The equivalence surcharge its tax category adds, %, and its amount. */
  surchargeRate?: string;
  surcharge?: number;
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

/** A rate as the sheet reads it: up to two decimals, with a dot or a comma. */
export const RATE = /^\d+(?:[.,]\d{1,2})?$/;

/** `numerator / denominator` rounded half up, both positive integers. */
const halfUp = (numerator: number, denominator: number): number => Math.floor((2 * numerator + denominator) / (2 * denominator));

/** A rate as typed («21», «5,5»), in hundredths of a percent, or `undefined` when it is not one. */
export function rateOf(text: string): number | undefined {
  const trimmed = text.trim();
  if (!RATE.test(trimmed)) return undefined;
  const [whole, fraction = ''] = trimmed.replace(',', '.').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** The tax of `base` cents at `rate` hundredths of a percent, rounded half up as the server closes it. */
export const taxAt = (base: number, rate: number): number => halfUp(base * rate, 10000);

function itemBase(line: DraftLine, money: Money, locale: string): { base: number; rate: number; surcharge: number } | undefined {
  const quantity = readQuantity(line.quantity, locale);
  const cents = centsFromAmount(line.price, money);
  const rate = rateOf(line.taxRate);
  if (!quantity.ok || cents === undefined || rate === undefined) return undefined;
  return { base: halfUp(quantity.thousandths * cents, 1000), rate, surcharge: rateOf(line.surchargeRate ?? '') ?? 0 };
}

/** The figures of a rate with its surcharge, which is rounded on its own. */
function closed({ base, rate, surcharge }: { base: number; rate: number; surcharge: number }): RateFigures {
  const figures = { rate: String(rate / 100), base, tax: taxAt(base, rate) };
  return surcharge ? { ...figures, surchargeRate: String(surcharge / 100), surcharge: taxAt(base, surcharge) } : figures;
}

export function sheetFigures(lines: readonly DraftLine[], money: Money | undefined, locale: string): SheetFigures {
  const bases = new Map<number, number>();
  const subtotals = new Map<number, number>();
  const byRate = new Map<string, { base: number; rate: number; surcharge: number }>();
  let section: number | null = null;
  for (const line of lines) {
    if (line.kind === 'section') {
      section = line.uid;
      subtotals.set(line.uid, 0);
    }
    const read = line.kind === 'item' && money ? itemBase(line, money, locale) : undefined;
    if (!read) continue;
    bases.set(line.uid, read.base);
    const key = `${read.rate}+${read.surcharge}`;
    byRate.set(key, { ...read, base: (byRate.get(key)?.base ?? 0) + read.base });
    if (section !== null) subtotals.set(section, (subtotals.get(section) ?? 0) + read.base);
  }
  const rates = [...byRate.values()].map(closed);
  const base = rates.reduce((sum, entry) => sum + entry.base, 0);
  const tax = rates.reduce((sum, entry) => sum + entry.tax + (entry.surcharge ?? 0), 0);
  return { base, tax, total: base + tax, rates, bases, subtotals };
}
