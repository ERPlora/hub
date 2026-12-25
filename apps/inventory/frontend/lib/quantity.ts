// Quantities of the inventory screens: what a person types into the exact decimal the API takes,
// with the server's rules (services.imports.parse_quantity): at most three decimals (a gram in a kilo),
// never negative, its thousands read as in any large figure of the Hub (`readFigure`). Whether a quantity fits
// its unit's step is the server's to say. Arithmetic is exact, in thousandths (BigInt), never floats.
import { readFigure } from '@erplora/ui/components';

/** Thousandths: the finest step of any unit. */
const PLACES = 3;
const SCALE = 10n ** BigInt(PLACES);

const QUANTITY = /^\d+(\.\d{1,3})?$/;

/** Both readings of a quantity that reads two ways, as the server writes them. */
export interface TwoWays {
  grouped: string;
  decimal: string;
}
export type QuantityRead = { ok: true; value: string | null } | { ok: false; zero?: true; twoWays?: TwoWays };

/** What a quantity field holds in the page's `locale`: `{ ok, value }` with the API decimal (`null` when empty), or
 *  `{ ok: false }`; with `positive`, a zero is refused too (`zero: true`). */
export function readQuantity(text: string, locale: string, { positive = false } = {}): QuantityRead {
  const read = readFigure(text, locale);
  if (!read.ok) {
    if (read.reason === 'not_figure' || !QUANTITY.test(read.grouped)) return { ok: false };
    return { ok: false, twoWays: { grouped: read.grouped, decimal: read.decimal } };
  }
  if (read.value === null) return read;
  if (!QUANTITY.test(read.value)) return { ok: false };
  if (positive && toThousandths(read.value) === 0n) return { ok: false, zero: true };
  return read;
}

/** A decimal string («-2.250», «4.5») in thousandths. */
function toThousandths(value: string): bigint {
  const negative = value.trim().startsWith('-');
  const [whole, fraction = ''] = value.trim().replace(/^[-+]/, '').split('.');
  const amount = BigInt(whole || '0') * SCALE + BigInt((fraction + '000').slice(0, PLACES) || '0');
  return negative ? -amount : amount;
}

/** Thousandths back to the shortest decimal string («-0.5», «12.25», «0»). */
function fromThousandths(amount: bigint): string {
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const whole = absolute / SCALE;
  const fraction = (absolute % SCALE).toString().padStart(PLACES, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}

/** The count's «Difference»: what was counted minus what the system says, exact and signed. */
export function quantityDifference(counted: string, current: string): string {
  return fromThousandths(toThousandths(counted) - toThousandths(current));
}
