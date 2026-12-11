// The order on screen (SALES_ORDER-F02 to F04, F10, F12): its customer, its lines in the order they were added (one per
// product), the delivery day and the note, and what it adds up to with `lib/totals`. Nothing is saved here: the page
// sends `linesIn()` and `weightsIn()` with its operations.
import { computed, ref } from 'vue';

import { type DraftLine, readKilos, totals } from '../lib/totals';
import type { CustomerRow, LineIn, OrderOut, ProductRow, WeightIn } from '../operations';

export interface DraftItem {
  productId: string;
  name: string;
  unit: string;
  /** Cents without VAT, per box or per kilo. */
  price: number;
  taxRate: string;
  weighed: boolean;
  boxWeight: string | null;
  boxes: number;
  /** Percent as the API writes it. */
  discount: string;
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

function itemOf(row: ProductRow, boxes: number): DraftItem {
  return {
    productId: row.product_id,
    name: row.name,
    unit: row.unit,
    price: row.price,
    taxRate: row.tax_rate,
    weighed: row.weighed,
    boxWeight: row.box_weight,
    boxes,
    discount: '0',
    kilos: null,
    outOfStock: row.out_of_stock,
  };
}

const lineOf = (item: DraftItem): DraftLine => ({
  boxes: item.boxes,
  price: item.price,
  taxRate: item.taxRate,
  discount: item.discount,
  weighed: item.weighed,
  boxWeight: item.boxWeight,
  kilos: item.kilos,
});

/** A percent written with a comma or a point, without its trailing zeros. */
const plainPercent = (value: string) => String(Number(value));

export function useOrderDraft(today = new Date().toISOString().slice(0, 10)) {
  const customer = ref<CustomerRow | null>(null);
  const items = ref<DraftItem[]>([]);
  const delivery = ref(nextWeekday(today));
  const note = ref('');
  const editing = ref<{ id: string; number: string } | null>(null);
  const figures = computed(() => totals(items.value.map(lineOf)));

  const find = (productId: string) => items.value.find((item) => item.productId === productId);
  const boxesOf = (productId: string) => find(productId)?.boxes ?? 0;

  function setBoxes(row: ProductRow, boxes: number): void {
    const kept = find(row.product_id);
    if (boxes <= 0) items.value = items.value.filter((item) => item.productId !== row.product_id);
    else if (kept) kept.boxes = boxes;
    else items.value = [...items.value, itemOf(row, boxes)];
  }

  /** Changes the boxes of a line already in the order. */
  function setLineBoxes(productId: string, boxes: number): void {
    const kept = find(productId);
    if (kept && boxes > 0) kept.boxes = boxes;
    else items.value = items.value.filter((item) => item.productId !== productId);
  }

  /** Sets a line's discount from what was typed (empty is none); `false` when it is no discount. */
  function setDiscount(productId: string, typed: string): boolean {
    const value = typed.trim().replace(',', '.') || '0';
    if (!DISCOUNT.test(value) || Number(value) > 100) return false;
    const kept = find(productId);
    if (kept) kept.discount = plainPercent(value);
    return true;
  }

  function setKilos(productId: string, typed: string | null): void {
    const kept = find(productId);
    if (kept) kept.kilos = typed === null ? null : readKilos(typed);
  }

  /** An order's boxes at today's prices (`rows`), without its discounts; what is no longer sold is left out. */
  function repeat(lines: { product_id: string; boxes: number }[], rows: ProductRow[]): void {
    for (const line of lines) {
      const row = rows.find((each) => each.product_id === line.product_id);
      if (!row) continue;
      setBoxes(row, line.boxes);
      const kept = find(row.product_id);
      if (kept) kept.discount = '0';
    }
  }

  /** A pending order to change, as it was saved. */
  function load(order: OrderOut, owner: CustomerRow): void {
    customer.value = owner;
    editing.value = { id: order.id, number: order.number };
    delivery.value = order.delivery_date;
    note.value = order.note;
    items.value = order.lines.map((line) => ({
      productId: line.product_id,
      name: line.name,
      unit: line.unit,
      price: line.unit_price,
      taxRate: line.tax_rate,
      weighed: line.weighed,
      boxWeight: line.box_weight,
      boxes: line.boxes,
      discount: plainPercent(line.discount),
      kilos: line.kilos,
      outOfStock: false,
    }));
  }

  function reset(): void {
    customer.value = null;
    items.value = [];
    editing.value = null;
    note.value = '';
    delivery.value = nextWeekday(today);
  }

  const linesIn = (): LineIn[] => items.value.map((item) => ({ product_id: item.productId, boxes: item.boxes, discount: item.discount }));
  const weightsIn = (): WeightIn[] =>
    items.value.filter((item) => item.weighed && item.kilos !== null).map((item) => ({ product_id: item.productId, kilos: item.kilos as string }));

  return { customer, items, delivery, note, editing, figures, boxesOf, setBoxes, setLineBoxes, setDiscount, setKilos, repeat, load, reset, linesIn, weightsIn };
}

export type OrderDraft = ReturnType<typeof useOrderDraft>;
