// The lines of a manual invoice (INVOICE-F03) as the form keeps them (what is typed: «1,5», «12,50», «7»)
// and as `invoice.invoice.create` takes them: the quantity as a decimal with a dot, the price WITHOUT the tax
// in cents, the rate %, declared with the tax of the business's territory (VAT, IGIC or IPSI; TAX-F11). The
// server computes the tax, closed once per rate; the form only checks that each line can be sent. A section or a note
// is its description alone and travels so, in its place.
import { centsFromAmount, formatPercent, type Money } from '../lib/format';
import { readQuantity, sentQuantity } from '../lib/quantity';
import type { ConvertLineIn, InvoiceLineOut } from '../../../../frontend/generated/operation-types/invoice';

/** A line on screen; `uid` names its hooks (`invoice-line-<uid>-…`) and survives removing another line. */
export interface DraftLine {
  uid: number;
  kind: InvoiceLineOut['kind'];
  description: string;
  quantity: string;
  price: string;
  taxRate: string;
  /** On the invoice of a quote, the position of the quote's item this one invoices. */
  source?: number;
  /** The product of Inventory or the service of Services the item was taken from. */
  productId?: string;
  serviceId?: string;
  /** The tax category that gives its rate, until another rate is typed. */
  taxCategoryKey?: string;
  /** The equivalence surcharge its tax category adds to its rate, %. */
  surchargeRate?: string;
}

/** A line made before it has a place in the table. */
export type NewLine = Omit<DraftLine, 'uid'>;

/** One unit at `taxRate` (the territory's general rate, as typed; blank while it is not known or the
 *  territory has no rule of its own tax), as the old form started a line at 21. */
export function blankLine(uid: number, taxRate = ''): DraftLine {
  return { uid, kind: 'item', description: '', quantity: '1', price: '', taxRate };
}

/** An item nobody wrote, as a new sheet or «+ Item» leaves it: neither a description nor a price. It is not sent. */
export const blankItem = (line: DraftLine): boolean => line.kind === 'item' && !line.description.trim() && !line.price.trim();

/** An item has a description, a quantity above zero that reads one way in the page's `locale`, a price and a rate written. */
export function itemReady(line: DraftLine, locale: string): boolean {
  const quantity = readQuantity(line.quantity, locale);
  return line.description.trim() !== '' && quantity.ok && quantity.thousandths > 0 && line.price.trim() !== '' && line.taxRate.trim() !== '';
}

/** Every item is ready, and every section and note has its description. */
export function linesReady(lines: readonly DraftLine[], locale: string): boolean {
  return lines.length > 0 && lines.every((line) => (line.kind === 'item' ? itemReady(line, locale) : line.description.trim() !== ''));
}

/** The 1-based number of the first line whose price cannot be read in the business's `money`, or `null`. */
export function unreadablePrice(lines: readonly DraftLine[], money?: Money): number | null {
  const index = lines.findIndex((line) => line.kind === 'item' && centsFromAmount(line.price, money) === undefined);
  return index === -1 ? null : index + 1;
}

/** `line` with `value` typed into `field`: another rate no longer follows its tax category. */
export function edited(line: DraftLine, field: 'description' | 'quantity' | 'price' | 'taxRate', value: string): DraftLine {
  const retyped = field === 'taxRate' && value !== line.taxRate;
  return { ...line, [field]: value, ...(retyped ? { taxCategoryKey: undefined, surchargeRate: undefined } : {}) };
}

/** The rate as typed («10,5»), as a decimal with a dot («10.5»). */
function sentRate(line: Pick<DraftLine, 'taxRate'>): string {
  return line.taxRate.trim().replace(',', '.');
}

/** The rate as the sheet reads it, its sign where the language puts it («21%», «10,5 %»); none typed is «—». */
export function rateText(line: Pick<DraftLine, 'taxRate'>, locale: string): string {
  return formatPercent(sentRate(line), locale);
}

/** A line as the command takes it, its quantity read in the page's `locale` and its price in minor units of the
 *  business's `money` (call it once `linesReady` and `unreadablePrice` find nothing wrong). */
export function linePayload(line: DraftLine, locale: string, money?: Money): ConvertLineIn {
  if (line.kind !== 'item') return { kind: line.kind, description: line.description.trim() };
  const item = {
    description: line.description.trim(),
    quantity: sentQuantity(line.quantity, locale),
    unit_price: centsFromAmount(line.price, money) ?? 0,
    tax_rate: sentRate(line),
    ...(line.taxCategoryKey ? { tax_category_key: line.taxCategoryKey } : {}),
    ...(line.productId ? { product_id: line.productId } : {}),
    ...(line.serviceId ? { service_id: line.serviceId } : {}),
  };
  return line.source ? { ...item, quote_position: line.source } : item;
}
