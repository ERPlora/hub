// The types of an app's operations the assistant of the browser asks for: the file the build leaves for that app, whole
// or only what the operations named use.
import { describe, expect, it, vi } from 'vitest';

import { definitionsOf, MAX_DEFINITIONS_CHARS } from './assistant-definitions';

const SHOP = `export interface Operations {
  'shop.order.create': { input: OrderIn; output: OrderOut; };
  'shop.order.list': { input: PageIn & { search?: string; }; output: Page<OrderOut>; };
  'shop.stock.move': { input: StockMove; output: Record<string, never>; };
  'shop.stock.set': { /** Counted. */ input: StockIn$1; output: Record<string, never>; };
  'shop.tag.list': { input: PageIn; output: Page<Tag>; };
}
/** A page of a list. */
interface Page<T> {
  rows: T[];
}
interface PageIn {
  limit?: number;
}
interface StockIn {
  absolute: number;
}
interface StockIn$1 {
  units: number;
}
/** A line of an order: never a Tag. */
interface LineIn {
  product: string;
}
interface OrderIn {
  lines: LineIn[];
  allergens?: Allergen[];
}
declare const ALLERGENS: readonly ["gluten", "StockIn$1"];
type Allergen = (typeof ALLERGENS)[number];
interface OrderOut {
  id: string;
  parent: OrderOut | null;
}
type StockMove = {
  from: Tag;
} | {
  to: LineIn;
} & PageIn;
/**
 * A tag.
 */
type Tag =
  | 'red'
  | 'blue';
`;

const files = { '../../../frontend/definitions/shop.d.ts': async () => SHOP };
const told = (operations?: string[]) => definitionsOf('shop', operations, files);
const declared = (text: string) => [...text.matchAll(/^(?:declare )?(?:interface|type|const) ([\w$]+)/gm)].map(([, name]) => name);

describe("an app's definitions", () => {
  it('come whole, as the build left them, when no operation is named', async () => {
    expect(await told()).toBe(SHOP);
    expect(await told([])).toBe(SHOP);
  });

  it('load the file of the app asked for and no other', async () => {
    const other = vi.fn(async () => '');
    await definitionsOf('shop', undefined, { ...files, '../../../frontend/definitions/other.d.ts': other });
    expect(other).not.toHaveBeenCalled();
  });

  it('of some operations are their lines and the types they use, through the ones those use', async () => {
    const text = await told(['shop.order.create']);
    expect(text).toContain("  'shop.order.create': { input: OrderIn; output: OrderOut; };");
    expect(text).not.toContain('shop.order.list');
    expect(declared(text)).toEqual(['LineIn', 'OrderIn', 'ALLERGENS', 'Allergen', 'OrderOut']);
    expect(text).toContain('/** A line of an order: never a Tag. */\ninterface LineIn {');
  });

  it('tell apart a type from the one with a suffix', async () => {
    expect(declared(await told(['shop.stock.set']))).toEqual(['StockIn$1']);
  });

  it('keep whole a type of several objects, with what each one uses', async () => {
    const text = await told(['shop.stock.move']);
    expect(text).toContain('type StockMove = {\n  from: Tag;\n} | {\n  to: LineIn;\n} & PageIn;');
    expect(declared(text)).toEqual(['PageIn', 'LineIn', 'StockMove', 'Tag']);
    expect(text).toContain("/**\n * A tag.\n */\ntype Tag =\n  | 'red'\n  | 'blue';");
  });

  it('say which of the operations named are not there', async () => {
    const text = await told(['shop.order.create', 'shop.order.erase']);
    expect(text).toContain('shop.order.create');
    expect(text).toContain('// Not an operation of this app: shop.order.erase');
  });

  it('too long to tell whole, are the lines of the operations and the request to name some', async () => {
    const long = `${SHOP}interface Long {\n${"  field: 'x';\n".repeat(MAX_DEFINITIONS_CHARS / 10)}}\n`;
    const text = await definitionsOf('shop', undefined, { 'shop.d.ts': async () => long });
    expect(text.length).toBeLessThan(MAX_DEFINITIONS_CHARS);
    expect(text).toContain("'shop.tag.list'");
    expect(declared(text)).toEqual([]);
    expect(text).toMatch(/name the operations you need/);
  });

  it('of an app without a file are an error that says so', async () => {
    await expect(definitionsOf('nothing', undefined, files)).rejects.toThrow('There are no definitions of the app "nothing".');
  });

  it('not built are an error that says how to build them', async () => {
    await expect(definitionsOf('shop', undefined, {})).rejects.toThrow('uv run pnpm build:definitions');
  });
});
