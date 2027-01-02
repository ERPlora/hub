// The order on screen (SALES_ORDER-F02 to F04, F10, F12): its customer, its lines in the order they were added (one per
// product), the delivery day and the note, and what it adds up to with `lib/totals`. Nothing is saved here: the page
// sends `linesIn()` and `weightsIn()` with its operations.
import { computed, type MaybeRefOrGetter, type Ref, ref, toValue } from 'vue';

import { type DraftLine, readKilos, totals } from '../lib/totals';
import type { CustomerRow, LineIn, OrderOut, ProductRow, WeightIn } from '../../../../frontend/generated/operation-types/sales_order';
import { isPriced, type PricedRow } from '../lib/pricedRow';

/** The discount the Price lists rule for a line's boxes gives it: its percent, as the API writes it, and the rule's name. */
export interface Offer {
  discount: string;
  rule: string;
}

export interface DraftItem {
  productId: string;
  name: string;
  unit: string;
  /** Cents without VAT, per `priceQuantity` boxes or per kilo. */
  price: number;
  priceQuantity: string;
  taxRate: string;
  surchargeRate: string;
  weighed: boolean;
  boxWeight: string | null;
  boxes: number;
  /** Percent as the API writes it, the one the line is priced with: the one typed in it or, without one, its rule's. */
  discount: string;
  /** Whether that discount was typed in the line: then it prevails over its rule's, also a typed 0. */
  typed: boolean;
  /** Its rule's discount, as the line was last priced; `null` without one. */
  offer: Offer | null;
  kilos: string | null;
  outOfStock: boolean;
}

const DISCOUNT = /^\d{1,3}(\.\d{1,2})?$/;

/** The weekday after `day` (YYYY-MM-DD): the day an order is delivered unless another is chosen. */
export function nextWeekday(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  do date.setUTCDate(date.getUTCDate() + 1);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
  return date.toISOString().slice(0, 10);
}

/** A percent written with a comma or a point, without its trailing zeros. */
const plainPercent = (value: string) => String(Number(value));

const offerOf = (row: ProductRow): Offer | null => (row.rule ? { discount: plainPercent(row.discount), rule: row.rule } : null);

/** The line takes the rule `row` brings for its boxes, and its discount unless one was typed. */
function takeOffer(item: DraftItem, row: ProductRow): void {
  item.offer = offerOf(row);
  if (!item.typed) item.discount = item.offer?.discount ?? '0';
}

/** Its kilos were weighed for the boxes it had: with other boxes, the line is weighed again. */
function changeBoxes(item: DraftItem, boxes: number): void {
  if (item.boxes !== boxes) Object.assign(item, { boxes, kilos: null });
}

function itemOf(row: PricedRow, boxes: number): DraftItem {
  const offer = offerOf(row);
  return {
    productId: row.product_id,
    name: row.name,
    unit: row.unit,
    price: row.price,
    priceQuantity: row.price_quantity,
    taxRate: row.tax_rate,
    surchargeRate: row.surcharge_rate,
    weighed: row.weighed,
    boxWeight: row.box_weight,
    boxes,
    discount: offer?.discount ?? '0',
    typed: false,
    offer,
    kilos: null,
    outOfStock: row.out_of_stock,
  };
}

const lineOf = (item: DraftItem): DraftLine => ({
  boxes: item.boxes,
  price: item.price,
  priceQuantity: item.priceQuantity,
  taxRate: item.taxRate,
  surchargeRate: item.surchargeRate,
  discount: item.discount,
  weighed: item.weighed,
  boxWeight: item.boxWeight,
  kilos: item.kilos,
});

interface DraftState {
  customer: Ref<CustomerRow | null>;
  items: Ref<DraftItem[]>;
  delivery: Ref<string>;
  note: Ref<string>;
  editing: Ref<{ id: string; number: string } | null>;
  /** What was typed in each line's discount that is no discount; while there is any, the order is not sent. */
  refusedDiscounts: Ref<Readonly<Record<string, string>>>;
  /** Goes up each time the boxes of a line are put down or changed: a volume price depends on them. */
  boxEdits: Ref<number>;
}

/** What changes the lines of the order on screen. */
function lineActions({ items, refusedDiscounts, boxEdits }: DraftState) {
  const find = (productId: string) => items.value.find((item) => item.productId === productId);
  const putRight = (productId: string) => {
    if (productId in refusedDiscounts.value)
      refusedDiscounts.value = Object.fromEntries(Object.entries(refusedDiscounts.value).filter(([key]) => key !== productId));
  };
  const drop = (productId: string) => {
    items.value = items.value.filter((item) => item.productId !== productId);
    putRight(productId);
  };

  function setBoxes(row: PricedRow, boxes: number): void {
    const kept = find(row.product_id);
    if (boxes <= 0) drop(row.product_id);
    else if (kept) changeBoxes(kept, boxes);
    else items.value = [...items.value, itemOf(row, boxes)];
    boxEdits.value += 1;
  }

  /** Changes the boxes of a line already in the order; none takes it out. */
  function setLineBoxes(productId: string, boxes: number): void {
    const kept = find(productId);
    if (kept && boxes > 0) changeBoxes(kept, boxes);
    else drop(productId);
    boxEdits.value += 1;
  }

  /** Sets a line's discount from what was typed (empty gives it back its rule's, if any); `false` when it is no
   *  discount, which is kept as typed among the refused ones. */
  function setDiscount(productId: string, typed: string): boolean {
    const value = typed.trim().replace(',', '.');
    if (value && (!DISCOUNT.test(value) || Number(value) > 100)) {
      refusedDiscounts.value = { ...refusedDiscounts.value, [productId]: typed };
      return false;
    }
    const kept = find(productId);
    if (kept) Object.assign(kept, value ? { discount: plainPercent(value), typed: true } : { discount: kept.offer?.discount ?? '0', typed: false });
    putRight(productId);
    return true;
  }

  function setKilos(productId: string, typed: string | null): void {
    const kept = find(productId);
    if (kept) kept.kilos = typed === null ? null : readKilos(typed);
  }

  /** An order's boxes at today's prices (`rows`), without the discounts typed in it; what is no longer sold, or cannot
   *  be priced yet, is left out. */
  function repeat(lines: { product_id: string; boxes: number }[], rows: ProductRow[]): void {
    for (const line of lines) {
      const row = rows.find((each) => each.product_id === line.product_id);
      if (!row || !isPriced(row)) continue;
      setBoxes(row, line.boxes);
      const kept = find(row.product_id);
      if (kept) takeOffer(Object.assign(kept, { typed: false }), row);
    }
  }

  return { boxesOf: (productId: string) => find(productId)?.boxes ?? 0, setBoxes, setLineBoxes, setDiscount, setKilos, repeat };
}

/** The lines priced for the customer today from their `rows`, as the catalog prices them; a line they do not bring, or
 *  bring without a price, keeps its price. */
function reprice({ items }: DraftState, rows: ProductRow[]): void {
  for (const item of items.value) {
    const row = rows.find((each) => each.product_id === item.productId);
    if (row && isPriced(row)) takeOffer(Object.assign(item, { price: row.price, priceQuantity: row.price_quantity, taxRate: row.tax_rate, surchargeRate: row.surcharge_rate, outOfStock: row.out_of_stock }), row);
  }
}

/** A pending order to change, as it was saved. */
function loadOrder(state: DraftState, order: OrderOut, owner: CustomerRow): void {
  state.customer.value = owner;
  state.refusedDiscounts.value = {};
  state.editing.value = { id: order.id, number: order.number };
  state.delivery.value = order.delivery_date;
  state.note.value = order.note;
  state.items.value = order.lines.map((line) => ({
    productId: line.product_id,
    name: line.name,
    unit: line.unit,
    price: line.unit_price,
    priceQuantity: line.price_quantity,
    taxRate: line.tax_rate,
    surchargeRate: line.surcharge_rate,
    weighed: line.weighed,
    boxWeight: line.box_weight,
    boxes: line.boxes,
    discount: plainPercent(line.discount),
    typed: line.discount_typed,
    offer: line.rule ? { discount: plainPercent(line.discount), rule: line.rule } : null,
    kilos: line.kilos,
    outOfStock: false,
  }));
}

/** The delivery day: the weekday after `today` while nobody chose one (`chosen` is `null`), also once the day changes. */
function useDelivery(today: MaybeRefOrGetter<string>) {
  const chosen = ref<string | null>(null);
  const offered = computed(() => nextWeekday(toValue(today)));
  const delivery = computed({ get: () => chosen.value ?? offered.value, set: (day: string) => (chosen.value = day) });
  return { chosen, offered, delivery };
}

/** An order taken on `today`, the business's day (YYYY-MM-DD), which moves on with the screen open. */
export function useOrderDraft(today: MaybeRefOrGetter<string>) {
  const { chosen, offered, delivery } = useDelivery(today);
  const state: DraftState = {
    customer: ref<CustomerRow | null>(null),
    items: ref<DraftItem[]>([]),
    delivery,
    note: ref(''),
    editing: ref<{ id: string; number: string } | null>(null),
    refusedDiscounts: ref({}),
    boxEdits: ref(0),
  };
  const { items, refusedDiscounts } = state;
  const figures = computed(() => totals(items.value.map(lineOf)));
  /** The lines, the delivery day and the note, to tell what changed since the order was started or taken. */
  const content = () => JSON.stringify([items.value, chosen.value, state.note.value]);
  const opened = ref(content());

  function reset(): void {
    state.customer.value = null;
    items.value = [];
    state.editing.value = null;
    refusedDiscounts.value = {};
    state.note.value = '';
    chosen.value = null;
    opened.value = content();
  }

  const linesIn = (): LineIn[] =>
    items.value.map((item) => ({ product_id: item.productId, boxes: item.boxes, discount: item.typed ? item.discount : null }));
  const weightsIn = (): WeightIn[] =>
    items.value.filter((item) => item.weighed && item.kilos !== null).map((item) => ({ product_id: item.productId, kilos: item.kilos as string }));

  return {
    ...state,
    figures,
    /** The first line, in the order's order, whose discount is refused; `null` when none is. */
    refusedLine: computed(() => items.value.find((item) => item.productId in refusedDiscounts.value)?.productId ?? null),
    unsaved: computed(() => content() !== opened.value),
    ...lineActions(state),
    /** The day offered to a new order, chosen again, is none; a saved order keeps its own. */
    setDelivery: (day: string) => (chosen.value = !state.editing.value && day === offered.value ? null : day),
    setNote: (text: string) => (state.note.value = text),
    /** A price read again is nothing the person wrote: an order with nothing to save still has nothing to save. */
    reprice: (rows: ProductRow[]) => {
      const untouched = content() === opened.value;
      reprice(state, rows);
      if (untouched) opened.value = content();
    },
    load: (order: OrderOut, owner: CustomerRow) => {
      loadOrder(state, order, owner);
      opened.value = content();
    },
    reset,
    linesIn,
    weightsIn,
  };
}

export type OrderDraft = ReturnType<typeof useOrderDraft>;
