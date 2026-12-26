// What an order adds up to, as the server and the invoice close it (apps/sales_order/totals.py): a line is its
// quantity (boxes, or the kilos of one sold by weight: the real ones, or its boxes by the weight of a box), over the
// boxes its price is for (2,5 of a price for a hundred screws) to the thousandth, by its price after the discount,
// rounded half up to the cent once; the VAT is closed once per rate on that rate's base, and the equivalence surcharge of
// a rate apart on the same base. Integer arithmetic in thousandths and hundredths of a percent, never floats.

export interface DraftLine {
  boxes: number;
  /** Cents without VAT: per `priceQuantity` boxes, or per kilo of a line sold by weight, before the discount. */
  price: number;
  /** The boxes the price is for, as the API writes it: «100.000» of a price for a hundred screws; «1.000» for most. */
  priceQuantity: string;
  /** The VAT, without the equivalence surcharge. */
  taxRate: string;
  /** The equivalence surcharge on top of the VAT, as the API writes it («5.20»); none, or «0.00», without one. */
  surchargeRate?: string;
  /** Percent as the API writes it («5.5»). */
  discount: string;
  weighed: boolean;
  /** Kilos of a box; none counts a box as a kilo. */
  boxWeight: string | null;
  /** The real kilos, once weighed. */
  kilos: string | null;
}

export interface RateFigures {
  rate: string;
  surchargeRate: string;
  base: number;
  tax: number;
  surcharge: number;
  estimated: boolean;
}

export interface Totals {
  rates: RateFigures[];
  base: number;
  tax: number;
  total: number;
  estimated: boolean;
  toWeigh: number;
}

/** `value` in units of 10^-places, rounded (it already has at most that many decimals). */
function scaled(value: string, places: number): number {
  return Math.round(Number(value) * 10 ** places);
}

/** `numerator / denominator` rounded half up, for numbers that are not negative. */
function halfUp(numerator: number, denominator: number): number {
  return Math.floor((numerator + denominator / 2) / denominator);
}

export function netPrice(price: number, discount: string): number {
  return halfUp(price * (10000 - scaled(discount, 2)), 10000);
}

const unweighed = (line: DraftLine) => line.weighed && line.kilos === null;

/** The quantity in thousandths: of boxes, or of kilos. */
function thousandths(line: DraftLine): number {
  if (!line.weighed) return line.boxes * 1000;
  if (line.kilos !== null) return scaled(line.kilos, 3);
  return line.boxes * (line.boxWeight === null ? 1000 : scaled(line.boxWeight, 3));
}

/** The kilos of a line sold by weight (the real ones, or its boxes by the weight of a box); the boxes of any other. */
export function lineKilos(line: DraftLine): number {
  return thousandths(line) / 1000;
}

/** The thousandths of the price's quantity the line counts, rounded half up as its invoice counts them. */
function pricedThousandths(line: DraftLine): number {
  return halfUp(thousandths(line) * 1000, scaled(line.priceQuantity, 3));
}

export function lineAmount(line: DraftLine): number {
  return halfUp(pricedThousandths(line) * netPrice(line.price, line.discount), 1000);
}

const taxAt = (base: number, rate: string) => halfUp(base * scaled(rate, 2), 10000);

/** The lines of each VAT rate and surcharge, the highest first, as the invoice closes them apart. */
function byRate(lines: DraftLine[]): [string, string, DraftLine[]][] {
  const keys = new Map<string, [string, string, DraftLine[]]>();
  for (const line of lines) {
    const surcharge = line.surchargeRate ?? '0';
    const key = `${scaled(line.taxRate, 2)}+${scaled(surcharge, 2)}`;
    if (!keys.has(key)) keys.set(key, [line.taxRate, surcharge, []]);
    keys.get(key)?.[2].push(line);
  }
  return [...keys.values()].sort(([a, x], [b, y]) => Number(b) - Number(a) || Number(y) - Number(x));
}

export function totals(lines: DraftLine[]): Totals {
  const rates = byRate(lines).map(([rate, surchargeRate, own]) => {
    const base = own.reduce((sum, line) => sum + lineAmount(line), 0);
    return { rate, surchargeRate, base, tax: taxAt(base, rate), surcharge: taxAt(base, surchargeRate), estimated: own.some(unweighed) };
  });
  const base = rates.reduce((sum, rate) => sum + rate.base, 0);
  const tax = rates.reduce((sum, rate) => sum + rate.tax + rate.surcharge, 0);
  const toWeigh = lines.filter(unweighed).length;
  return { rates, base, tax, total: base + tax, estimated: toWeigh > 0, toWeigh };
}

/** Kilos as typed («10,35» or «10.35») in the form the API takes, or `null` when they are not kilos above zero with
 *  up to three decimals. */
export function readKilos(text: string): string | null {
  const typed = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(typed) || Number(typed) <= 0) return null;
  return typed;
}
