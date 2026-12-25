// How many of an item, as typed on a sheet: a figure that can be large (`readFigure`), never negative and with up to
// three decimals.
import { readFigure } from '@erplora/ui/components';

export type QuantityRead =
  | { ok: true; thousandths: number }
  | { ok: false; reason: 'not_quantity' }
  /** `grouped` and `decimal` are what it can be: 2500 and 2.5. */
  | { ok: false; reason: 'two_ways'; grouped: number; decimal: number };

const QUANTITY = /^\d+(?:\.\d{1,3})?$/;

export function readQuantity(text: string, locale: string): QuantityRead {
  const read = readFigure(text, locale);
  if (read.ok && read.value !== null && QUANTITY.test(read.value)) return { ok: true, thousandths: Math.round(Number(read.value) * 1000) };
  if (read.ok || read.reason === 'not_figure' || !QUANTITY.test(read.grouped)) return { ok: false, reason: 'not_quantity' };
  return { ok: false, reason: 'two_ways', grouped: Number(read.grouped), decimal: Number(read.decimal) };
}

/** A quantity as the server reads it («1.250,5» → «1250.5»); one that cannot be read, as typed. */
export function sentQuantity(text: string, locale: string): string {
  const read = readQuantity(text, locale);
  return read.ok ? String(read.thousandths / 1000) : text.trim();
}
