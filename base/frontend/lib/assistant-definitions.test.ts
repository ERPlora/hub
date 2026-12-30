// The types of an app's operations the assistant of the browser asks for: the file the build leaves for that app, whole
// or only what the operations named use.
import { describe, expect, it, vi } from 'vitest';

import { DEFINITION_FILES, definitionsOf, MAX_DEFINITIONS_CHARS } from './assistant-definitions';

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

/** Lines of the file of inventory: another app adds a field to `ProductIn`, and TypeScript merges the two. */
const INVENTORY = `export interface Operations {
  'inventory.product.create': { input: ProductCreateIn; output: ProductOut; };
}
interface ProductCreateIn extends ProductIn {
  attempt_key?: string;
}
interface ProductIn {
  name: string;
  sku: string;
  price: number;
}
interface ProductIn {
  /** On unless sent off. */
  show_on_website?: boolean;
}
`;

/** Lines of the file of reservation. */
const RESERVATION = `export interface Operations {
  'reservation.availability.day': { input: DayIn; output: DayOut; };
  'reservation.availability.tables': { input: TablesIn; output: FreeTablesOut; };
  'reservation.reservation.cancel': { input: CancelIn; output: ReservationOut; };
  'reservation.reservation.create': { input: ReservationIn; output: ReservationOut; };
  'reservation.reservation.list': { input: ReservationListIn; output: Page<ReservationOut>; };
  'reservation.settings.get': { input: NoInput; output: SettingsOut; };
  'reservation.waitlist.list': { input: WaitlistListIn; output: Page<WaitlistOut>; };
}
type NoInput = Record<string, never>;
interface CancelIn extends ReservationRefIn {
  reason?: string;
  on_behalf_of?: string | null;
}
`;

const files = { '../../../frontend/definitions/shop.d.ts': async () => SHOP };
const told = (operations?: string[]) => definitionsOf('shop', operations, files);
const declared = (text: string) => [...text.matchAll(/^(?:declare )?(?:interface|type|const) ([\w$]+)/gm)].map(([, name]) => name);
const reservation = (operations: string[]) => definitionsOf('reservation', operations, { 'reservation.d.ts': async () => RESERVATION });
const operationLines = (text: string) => [...text.matchAll(/^ {2}'([\w.]+)'/gm)].map(([, name]) => name);
const built = Object.keys(DEFINITION_FILES);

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

describe('a type declared more than once', () => {
  it('comes with every declaration of it', async () => {
    const text = await definitionsOf('inventory', ['inventory.product.create'], { 'inventory.d.ts': async () => INVENTORY });
    expect(declared(text)).toEqual(['ProductCreateIn', 'ProductIn', 'ProductIn']);
    expect(text).toContain('  price: number;');
    expect(text).toContain('  show_on_website?: boolean;');
  });

  it.skipIf(built.length === 0)('comes with every declaration of it in each file the build leaves', async () => {
    const twice: string[] = [];
    for (const path of built) {
      const text = await DEFINITION_FILES[path]();
      const app = (path.split('/').at(-1) ?? '').replace(/\.d\.ts$/, '');
      const told = declared(await definitionsOf(app, operationLines(text), DEFINITION_FILES));
      const all = declared(text);
      const count = (names: string[], name: string) => names.filter((one) => one === name).length;
      for (const name of new Set(all.filter((one, at) => all.indexOf(one) !== at))) {
        twice.push(`${app}: ${name}`);
        expect(count(told, name), `${app}: ${name}`).toBe(count(all, name));
      }
    }
    expect(twice.length).toBeGreaterThan(0);
  });
});

describe('the operations named to hub_describe', () => {
  it('may be an entity of the index with its actions, as the index groups them', async () => {
    const text = await reservation(['reservation(create!,list)', 'availability(day, tables)']);
    expect(operationLines(text)).toEqual([
      'reservation.reservation.create',
      'reservation.reservation.list',
      'reservation.availability.day',
      'reservation.availability.tables',
    ]);
    expect(text).not.toContain('//');
  });

  it('may be an entity alone, which is all its operations', async () => {
    expect(operationLines(await reservation(['reservation']))).toEqual([
      'reservation.reservation.cancel',
      'reservation.reservation.create',
      'reservation.reservation.list',
    ]);
  });

  it('may be an action alone that only one entity of the app has', async () => {
    const text = await reservation(['cancel!']);
    expect(operationLines(text)).toEqual(['reservation.reservation.cancel']);
    expect(declared(text)).toEqual(['CancelIn']);
  });

  it('that may be several tell them, and the others are read all the same', async () => {
    const text = await reservation(['list', 'settings.get', 'nothing.get']);
    expect(operationLines(text)).toEqual(['reservation.settings.get']);
    expect(text).toContain('// "list" may be reservation.reservation.list, reservation.waitlist.list: name one of them.\n');
    expect(text).toContain('// Not an operation of this app: nothing.get\n');
    expect(declared(text)).toEqual(['NoInput']);
  });

  it('none of which is one are told, with the operations of the app to choose from and no types', async () => {
    const text = await reservation(['nothing', 'reservation.nothing']);
    expect(text).toContain('// Not an operation of this app: nothing\n// Not an operation of this app: reservation.nothing\n');
    expect(operationLines(text)).toEqual(operationLines(RESERVATION));
    expect(declared(text)).toEqual([]);
  });
});
