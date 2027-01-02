// The basket of a table's page: the dishes and set menus a customer adds before sending the order. Its total is the
// menu's prices as the page shows them; the order sends only ids, and the server prices it again. A dish sold by a
// measure (a kilo, a litre) is ordered in its unit, and a quantity comes to its price times how many of the price's
// quantity it is, rounded once to the cent, as the till prices its line.
import type { MenuItemOut, SendLineIn } from '../../../../frontend/generated/operation-types/online_order';

/** The most portions of one line, as the server takes them. */
export const MAX_QUANTITY = 20;
/** The most of a measure one line orders, in its unit. */
export const MAX_MEASURE = 9999;
/** What a portion counts: a dish sold by the unit, or a set menu. */
export const PORTION_UNIT = 'ud';
/** How a set menu is measured: in portions, its price for one. */
export const PORTION: Pick<MenuItemOut, 'unit' | 'step' | 'price_quantity' | 'pricing_unit' | 'price_ratio'> = {
  unit: PORTION_UNIT,
  step: '1',
  price_quantity: '1',
  pricing_unit: PORTION_UNIT,
  price_ratio: [1, 1],
};

/** An option of a dish, or a dish of a set menu, as picked: once per time it was picked. A dish of a set menu carries
 *  the options chosen for it, each pick of it all of them. */
export interface BasketPick {
  id: string;
  name: string;
  price_delta: number;
  options?: BasketPick[];
}

export interface BasketLine {
  key: number;
  kind: 'dish' | 'menu';
  /** The dish's product or the set menu, by its id. */
  ref: string;
  name: string;
  price: number;
  picks: BasketPick[];
  /** Whole portions, or a measure in `unit` (0.532 kg). */
  quantity: number;
  notes: string;
  unit: string;
  /** How many of the price's quantity one of `unit` is, as numerator and denominator. */
  ratio: [number, number];
}

export function addLine(lines: BasketLine[], line: Omit<BasketLine, 'key'>): BasketLine[] {
  const key = Math.max(0, ...lines.map((one) => one.key)) + 1;
  return [...lines, { ...line, key }];
}

/** What a pick adds: its own price and, a dish of a set menu, its options'. */
function pickCents(pick: BasketPick): number {
  return pick.price_delta + (pick.options ?? []).reduce((sum, option) => sum + option.price_delta, 0);
}

export function unitPrice(line: Omit<BasketLine, 'key'>): number {
  return line.price + line.picks.reduce((sum, pick) => sum + pickCents(pick), 0);
}

/** What `quantity` comes to at `price`: the price × how many of the price's quantity it is (`ratio` for each one of its
 *  unit), rounded once to the nearest cent (half up), in whole numbers so that no binary fraction slips a cent. */
export function amountOf(price: number, quantity: number, [numerator, denominator]: [number, number]): number {
  const top = BigInt(price) * BigInt(Math.round(quantity * 1000)) * BigInt(numerator);
  const bottom = BigInt(denominator) * 1000n;
  return Number((2n * top + bottom) / (2n * bottom));
}

export function lineAmount(line: Omit<BasketLine, 'key'>): number {
  return amountOf(unitPrice(line), line.quantity, line.ratio);
}

export function basketTotal(lines: BasketLine[]): number {
  return lines.reduce((sum, line) => sum + lineAmount(line), 0);
}

/** How many things the order has: the portions of each line, and one for each line of a measure. */
export function basketCount(lines: BasketLine[]): number {
  return lines.reduce((sum, line) => sum + (line.unit === PORTION_UNIT ? line.quantity : 1), 0);
}

/** The line `key` with `quantity`; at zero it leaves the basket. */
export function setQuantity(lines: BasketLine[], key: number, quantity: number): BasketLine[] {
  if (quantity <= 0) return lines.filter((line) => line.key !== key);
  return lines.map((line) => (line.key === key ? { ...line, quantity } : line));
}

function counted(picks: BasketPick[]): NonNullable<SendLineIn['choices']> {
  const counts = new Map<string, number>();
  for (const pick of picks) counts.set(pick.id, (counts.get(pick.id) ?? 0) + 1);
  return [...counts].map(([option_id, quantity]) => {
    const options = picks.find((pick) => pick.id === option_id)?.options ?? [];
    return options.length ? { option_id, quantity, option_ids: options.map((option) => option.id) } : { option_id, quantity };
  });
}

/** What the order sends: each dish with its options and each set menu with its dishes, by their ids. */
export function toSend(lines: BasketLine[]): SendLineIn[] {
  return lines.map(({ kind, ref, picks, quantity, notes }) =>
    kind === 'dish'
      ? { product_id: ref, option_ids: picks.map((pick) => pick.id), quantity, notes }
      : { combo_id: ref, choices: counted(picks), quantity, notes },
  );
}
