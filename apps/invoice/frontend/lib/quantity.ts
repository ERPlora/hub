// How many of an item, as typed on a sheet: read as every amount of the Hub is (`parseMoney`), with up to three decimals
// and no currency. The sheet itself writes a stored quantity with the page's decimal mark («1,125», «1.125» in English),
// so only the page's thousands mark is in doubt: «2.500» in Spanish is not guessed.
import { decimalMark, type Money, parseMoney } from '@erplora/ui/components';

export type QuantityRead =
  | { ok: true; thousandths: number }
  | { ok: false; reason: 'not_quantity' }
  /** `grouped` and `decimal` are what it can be: 2500 and 2.5. */
  | { ok: false; reason: 'two_ways'; grouped: number; decimal: number };

/** ISO 4217's code for no currency, counted in thousandths. */
const NO_CURRENCY: Money = { currency: 'XXX', decimals: 3 };
const ONE_GROUP = { ',': /^[1-9]\d{0,2}\.\d{3}$/, '.': /^[1-9]\d{0,2},\d{3}$/ };

export function readQuantity(text: string, locale: string): QuantityRead {
  const read = parseMoney(text, { money: NO_CURRENCY });
  if (!read.ok || read.cents === null) return { ok: false, reason: 'not_quantity' };
  const oneGroup = ONE_GROUP[decimalMark(locale) === ',' ? ',' : '.'];
  if (oneGroup.test(text.replace(/\s/g, ''))) return { ok: false, reason: 'two_ways', grouped: read.cents, decimal: read.cents / 1000 };
  return { ok: true, thousandths: read.cents };
}

/** A quantity as the server reads it («1.250,5» → «1250.5»); one that cannot be read, as typed. */
export function sentQuantity(text: string, locale: string): string {
  const read = readQuantity(text, locale);
  return read.ok ? String(read.thousandths / 1000) : text.trim();
}
