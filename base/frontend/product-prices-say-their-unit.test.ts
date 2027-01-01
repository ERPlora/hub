// A product sold by a measure (a kilo, a litre, an hour) is priced for an amount of it, and every screen that writes
// its price says which: «32,00 € / kg». The platform writes it, with `perUnitPrice` around the amount, or with
// `pricePer` beside it (the till's tile shows it as its own chip). Each screen used to write the price its own way,
// and the ones nobody had fixed yet said «32,00 €» for a kilo of prawns (hub#3632, after hub#3312 and hub#3389).
//
// This guard reads base and every app. A file reads priced products when it names a type of an app's
// `operations/` that carries `pricing_unit` (or extends one), or an operation that answers one. In such a file, an
// amount `formatMoney` writes from a `.price` or a `.unit_price`, or in the column of a table keyed `price`, has to
// go through `perUnitPrice`, or the same thing has to say its unit with `pricePer`.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, HUB, hubFrontends, linesWhere, scriptBlocks, templateLinesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const SAY_THE_UNIT =
  "write a product's price with perUnitPrice(formatMoney(…), product, locale) of base/frontend/lib/money.ts " +
  "(«32,00 € / kg»), or show what it is for beside it with pricePer(product, locale)";
const SAY_THE_QUANTITY =
  "write a measured line's quantity with its unit: quantityWithUnit(line.quantity, line.unit, locale) («0,5 kg») " +
  'or, before its name, orderTicketQuantity(line.quantity, line.unit, locale) («2×», «0,5 kg»)';

/** What a guard needs to know which files read priced products. */
export interface PricedVocabulary {
  types: ReadonlySet<string>;
  operations: ReadonlySet<string>;
}

const PRICE_FIELDS = new Set(['price', 'unit_price']);

const nameOf = (name: ts.Node | undefined): string | undefined =>
  name && (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) ? name.text : undefined;

/** Every interface and type alias of `file`, with the text it is made of (members, `extends`, aliased type). */
function declarations(file: ts.SourceFile): Map<string, string> {
  const found = new Map<string, string>();
  const visit = (node: ts.Node): void => {
    if ((ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && nameOf(node.name) !== 'Operations') {
      found.set(node.name.text, node.getText(file));
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** Each operation `file` declares for the SDK (`interface Operations`), with the text of its output. */
function operationOutputs(file: ts.SourceFile): Map<string, string> {
  const found = new Map<string, string>();
  const visit = (node: ts.Node): void => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === 'Operations') {
      for (const member of node.members) {
        const name = nameOf(member.name);
        if (!name || !ts.isPropertySignature(member) || !member.type || !ts.isTypeLiteralNode(member.type)) continue;
        const output = member.type.members.find((m) => nameOf(m.name) === 'output');
        if (output && ts.isPropertySignature(output) && output.type) found.set(name, output.type.getText(file));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const mentions = (text: string, names: Iterable<string>): boolean =>
  [...names].some((name) => new RegExp(`\\b${name}\\b`).test(text));

/** A type of priced products: its price is for an amount of a unit. */
export const PRICED = /\bpricing_unit\b/;
/** A type of measured lines: its quantity is counted in a unit (`unit: 'kg'`), or priced in one. */
export const MEASURED = /(?:^|[\s;{(,])(?:pricing_)?unit\??\s*:/m;

/** The priced types of `sources` (an operation file's text by path): those that `carries` (`pricing_unit` by
 *  default), and those made of one; and the operations that answer one of them. */
export function pricedVocabulary(sources: Iterable<string>, carries: RegExp = PRICED): PricedVocabulary {
  const types = new Map<string, string>();
  const outputs = new Map<string, string>();
  for (const text of sources) {
    const file = ts.createSourceFile('operations.ts', text.replace(/\/\*\*.*?\*\//gs, ''), ts.ScriptTarget.Latest, true);
    // Two apps may give one name to their own types: what each says counts.
    for (const [name, body] of declarations(file)) types.set(name, `${types.get(name) ?? ''}\n${body}`);
    for (const [name, output] of operationOutputs(file)) outputs.set(name, output);
  }
  const priced = new Set([...types].filter(([, body]) => carries.test(body)).map(([name]) => name));
  let grew = true;
  while (grew) {
    const more = [...types].filter(([name, body]) => !priced.has(name) && mentions(body, priced)).map(([name]) => name);
    more.forEach((name) => priced.add(name));
    grew = more.length > 0;
  }
  const operations = new Set([...outputs].filter(([, output]) => mentions(output, priced)).map(([name]) => name));
  return { types: priced, operations };
}

/** The types of every app's operations, as the texts of their files: the generated ones and, of an app that still
 *  writes them by hand, those of its `operations/` folder and the ones beside it (`operations.ts`,
 *  `operations-public.ts`). */
function operationSources(hub = HUB): string[] {
  const own = (dir: string, named: RegExp): string[] => {
    if (!existsSync(dir)) return [];
    const names = readdirSync(dir).filter((name) => named.test(name) && !name.endsWith('.test.ts'));
    return names.map((name) => readFileSync(join(dir, name), 'utf8'));
  };
  const byHand = readdirSync(join(hub, 'apps')).flatMap((app) => {
    const frontend = join(hub, 'apps', app, 'frontend');
    return [...own(frontend, /^operations(?:-[\w-]+)?\.ts$/), ...own(join(frontend, 'operations'), /\.ts$/)];
  });
  return [...byHand, ...own(join(hub, 'frontend/generated/operation-types'), /\.ts$/)];
}

function readsPricedProducts(text: string, vocabulary: PricedVocabulary): boolean {
  return mentions(text, vocabulary.types) || [...vocabulary.operations].some((op) => text.includes(`'${op}'`));
}

/** Whether `node` sits in an object written as a table column keyed `price` or `unit_price`. */
function inPriceColumn(node: ts.Node): boolean {
  for (let up = node.parent; up; up = up.parent) {
    if (!ts.isObjectLiteralExpression(up)) continue;
    const key = up.properties.find((p) => ts.isPropertyAssignment(p) && nameOf(p.name) === 'key');
    if (key && ts.isPropertyAssignment(key) && ts.isStringLiteralLike(key.initializer)) return PRICE_FIELDS.has(key.initializer.text);
  }
  return false;
}

/** The thing whose price `node` (a `formatMoney` call) writes, as written (`product`, `props.line`); `''` for a table
 *  column's cell, `undefined` when it writes no price. */
function pricedThing(node: ts.CallExpression): string | undefined {
  const [amount] = node.arguments;
  const read = amount && bare(amount);
  if (read && (ts.isPropertyAccessExpression(read) || ts.isPropertyAccessChain(read)) && PRICE_FIELDS.has(read.name.text)) {
    return read.expression.getText();
  }
  return inPriceColumn(node) ? '' : undefined;
}

const calls = (node: ts.Node, name: string): node is ts.CallExpression =>
  ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name;

const callsOneOf = (node: ts.Node, names: ReadonlySet<string>): node is ts.CallExpression =>
  ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text);

/** The name and the body of `node` when it is a function of the file's own: `function price() {}` or
 *  `const money = () => …`. */
function ownFunction(node: ts.Node): { name: string; body: ts.Node } | undefined {
  if (ts.isFunctionDeclaration(node) && node.name && node.body) return { name: node.name.text, body: node.body };
  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer) return undefined;
  const value = node.initializer;
  return ts.isArrowFunction(value) || ts.isFunctionExpression(value) ? { name: node.name.text, body: value.body } : undefined;
}

/** What writes money in `text`: `formatMoney`, and each function of the file's own that hands its amount to it
 *  (`const money = (cents) => formatMoney(cents, …)`), so `money(line.unit_price)` is judged as the call it makes. */
function moneyWriters(text: string, name: string): Set<string> {
  const writers = new Set(['formatMoney']);
  for (const { code } of scriptBlocks(text, name)) {
    const file = ts.createSourceFile('writers.ts', code, ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node): void => {
      const own = ownFunction(node);
      if (own && /\bformatMoney\(/.test(own.body.getText(file))) writers.add(own.name);
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return writers;
}

/** Whether the `formatMoney` call `node` is the amount `perUnitPrice` writes. */
const wrapped = (node: ts.CallExpression): boolean =>
  ts.isCallExpression(node.parent) && calls(node.parent, 'perUnitPrice') && node.parent.arguments[0] === node;

/** A thing as a component's template names it: its script's `props.product` is `product` there. */
const asTemplate = (thing: string): string => thing.replace(/^props\./, '');

/** What `text` says the unit of with `pricePer(<thing>, …)`, as its template names it. */
function unitsSaid(text: string): Set<string> {
  return new Set([...text.matchAll(/\bpricePer\(\s*([\w$.?]+)/g)].map((match) => asTemplate(match[1])));
}

/** A template's call to one of `writers` with the price of a thing: the thing, as the template names it. */
const templatePrice = (writers: ReadonlySet<string>): RegExp =>
  new RegExp(`\\b(?:${[...writers].join('|')})\\(\\s*([\\w$.?]+?)\\??\\.(?:unit_)?price\\b`);

/** What `node` is read with: the function of the file's own around it (one search among others), else the file. */
function scopeOf(node: ts.Node): string {
  let scope: ts.Node | undefined;
  for (let up = node.parent; up; up = up.parent) if (ts.isFunctionDeclaration(up)) scope = up;
  return scope ? scope.getText() : node.getSourceFile().getText();
}

/** The lines of `text` (the file `name`) that write a priced product's price without what it is for. */
export function pricesWithoutUnit(text: string, name: string, vocabulary: PricedVocabulary): number[] {
  if (!text.includes('formatMoney') || !readsPricedProducts(text, vocabulary)) return [];
  const said = unitsSaid(text);
  const writers = moneyWriters(text, name);
  const script = linesWhere(text, name, (node) => {
    if (!callsOneOf(node, writers) || wrapped(node)) return false;
    const thing = pricedThing(node);
    return thing !== undefined && !said.has(asTemplate(thing)) && readsPricedProducts(scopeOf(node), vocabulary);
  });
  const price = templatePrice(writers);
  const template = templateLinesWhere(text, name, (line) => {
    const thing = price.exec(line)?.[1];
    return thing !== undefined && !line.includes('perUnitPrice(') && !said.has(thing);
  });
  return [...script, ...template].sort((a, b) => a - b);
}

/** Whether `node` reads the `quantity` of something (`line.quantity`, `props.line?.quantity`). */
function readsQuantity(node: ts.Expression | undefined): boolean {
  const read = node && bare(node);
  return !!read && (ts.isPropertyAccessExpression(read) || ts.isPropertyAccessChain(read)) && read.name.text === 'quantity';
}

const TEMPLATE_QUANTITY = /\bformatQuantity\(\s*[\w$.?]+?\??\.quantity\b/;

/** The lines of `text` (the file `name`) that write the quantity of a priced line bare, «0,5» for half a kilo: a
 *  line of the till, of a check or of a sale carries the unit it is counted in, and its quantity goes with it. */
export function quantitiesWithoutUnit(text: string, name: string, vocabulary: PricedVocabulary): number[] {
  if (!text.includes('formatQuantity') || !readsPricedProducts(text, vocabulary)) return [];
  const script = linesWhere(
    text,
    name,
    (node) => calls(node, 'formatQuantity') && readsQuantity(node.arguments[0]) && readsPricedProducts(scopeOf(node), vocabulary),
  );
  const template = templateLinesWhere(text, name, (line) => TEMPLATE_QUANTITY.test(line));
  return [...script, ...template].sort((a, b) => a - b);
}

describe('guardrail: a product sold by a measure says what its price is for, wherever it is written', () => {
  const vocabulary = pricedVocabulary([
    [
      'export interface SaleProductOut { id: string; price: number; price_quantity: string; pricing_unit: string }',
      'export interface ProductOut extends SaleProductOut { stock: string }',
      'export interface ServiceOut { id: string; price: number }',
      "declare module '@erplora/ui/sdk' { interface Operations {",
      "  'demo.product.list': { input: PageIn; output: Page<ProductOut> };",
      "  'demo.service.list': { input: PageIn; output: Page<ServiceOut> };",
      '} }',
    ].join('\n'),
  ]);

  it('knows the priced types, those made of one, and the operations that answer them', () => {
    expect([...vocabulary.types].sort()).toEqual(['ProductOut', 'SaleProductOut']);
    expect([...vocabulary.operations]).toEqual(['demo.product.list']);
  });

  it('finds each price of a priced product written without its unit, and lets the others be', () => {
    const planted = [
      "import type { ProductOut } from './operations';",
      'const a = formatMoney(product.price, locale, money);',
      'const b = formatMoney(props.line?.unit_price, locale, money);',
      "const c = [{ key: 'price', format: (value) => formatMoney(Number(value), locale, money) }];",
      'const d = perUnitPrice(formatMoney(product.price, locale, money), product, locale);',
      'const e = perUnitPrice(',
      '  formatMoney(row.price, locale, money), row, locale);',
      "const f = [{ key: 'price', format: (v, row) => perUnitPrice(formatMoney(Number(v), locale, money), row, locale) }];",
      'const g = formatMoney(tile.price, locale, money);',
      'const h = pricePer(tile, locale);',
      'const i = formatMoney(total, locale, money);',
      "const j = [{ key: 'cost', format: (value) => formatMoney(Number(value), locale, money) }];",
    ].join('\n');
    expect(pricesWithoutUnit(planted, 'Planted.ts', vocabulary)).toEqual([2, 3, 4]);
    // A file that reads no priced product (a service's price), by type or by operation, is not judged.
    expect(pricesWithoutUnit(planted.replace('ProductOut', 'ServiceOut'), 'Planted.ts', vocabulary)).toEqual([]);
    const byRead = "const page = await client.api.call('demo.product.list', {});\nconst a = formatMoney(row.price, locale, money);";
    expect(pricesWithoutUnit(byRead, 'Planted.ts', vocabulary)).toEqual([2]);
    // In a file of searches, each function is judged by what it reads: a service's search writes no product's price.
    const searches = [
      "function products() { return call('demo.product.list').rows.map((row) => formatMoney(row.price, locale, money)); }",
      "function services() { return call('demo.service.list').rows.map((row) => formatMoney(row.price, locale, money)); }",
    ].join('\n');
    expect(pricesWithoutUnit(searches, 'Planted.ts', vocabulary)).toEqual([1]);
  });

  it('reads a component’s script and template at their own lines', () => {
    const component = [
      '<template>',
      '  <span>{{ formatMoney(product.price, locale, money) }}</span>',
      '  <span>{{ perUnitPrice(formatMoney(product.price, locale, money), product, locale) }}</span>',
      '  <Tile :price="formatMoney(tile.price, locale, money)" :meta="pricePer(tile, locale)" />',
      '  <Tile :price="formatMoney(item.price, locale, money)" :meta="meta" />',
      '</template>',
      '<script setup lang="ts">',
      "import type { ProductOut } from './operations';",
      'const shown = formatMoney(props.product.price, locale.value, money.value);',
      'const meta = computed(() => pricePer(props.item, locale.value));',
      '</script>',
    ].join('\n');
    // The script's `props.item` is the template's `item`: its unit is said beside its price.
    expect(pricesWithoutUnit(component, 'Planted.vue', vocabulary)).toEqual([2, 9]);
  });

  it('sees through a money writer of the file’s own as through formatMoney itself', () => {
    const planted = [
      "import type { ProductOut } from './operations';",
      'const money = (cents: number) => formatMoney(cents, locale, sold);',
      'function price(cents: number): string { return formatMoney(cents, locale, sold); }',
      'const a = money(line.unit_price);',
      'const b = price(row.price);',
      'const c = perUnitPrice(money(line.unit_price), line, locale);',
      'const d = money(line.line_total);',
    ].join('\n');
    expect(pricesWithoutUnit(planted, 'Planted.ts', vocabulary)).toEqual([4, 5]);
    const component = [
      '<template>',
      '  <span>{{ money(line.unit_price) }}</span>',
      '  <span>{{ perUnitPrice(money(line.unit_price), line, locale) }}</span>',
      '  <span>{{ money(line.line_total) }}</span>',
      '</template>',
      '<script setup lang="ts">',
      "import type { ProductOut } from './operations';",
      'const money = (cents: number): string => formatMoney(cents, locale.value, sold.value);',
      '</script>',
    ].join('\n');
    expect(pricesWithoutUnit(component, 'Planted.vue', vocabulary)).toEqual([2]);
  });

  it('finds each quantity of a measured line written without its unit, and lets the others be', () => {
    const planted = [
      "import type { ProductOut } from './operations';",
      'const a = formatQuantity(line.quantity, locale);',
      'const b = formatQuantity(props.line?.quantity, locale.value);',
      'const c = quantityWithUnit(line.quantity, line.unit, locale);',
      'const d = orderTicketQuantity(line.quantity, line.unit, locale);',
      'const e = formatQuantity(product.stock, locale);',
    ].join('\n');
    expect(quantitiesWithoutUnit(planted, 'Planted.ts', vocabulary)).toEqual([2, 3]);
    expect(quantitiesWithoutUnit(planted.replace('ProductOut', 'ServiceOut'), 'Planted.ts', vocabulary)).toEqual([]);
    const component = [
      '<template>',
      '  <span>×{{ formatQuantity(line.quantity, locale) }}</span>',
      '  <span>{{ quantityWithUnit(line.quantity, line.unit, locale) }}</span>',
      '</template>',
      '<script setup lang="ts">',
      "import type { ProductOut } from './operations';",
      '</script>',
    ].join('\n');
    expect(quantitiesWithoutUnit(component, 'Planted.vue', vocabulary)).toEqual([2]);
    // A line counted in a unit is measured even with no price of its own (a line to refund).
    const measured = pricedVocabulary(['export interface RefundLineOut { line_id: string; unit: string; quantity: string }'], MEASURED);
    const refund = "import type { RefundLineOut } from './operations';\nconst a = formatQuantity(line.quantity, locale);";
    expect(quantitiesWithoutUnit(refund, 'Planted.ts', measured)).toEqual([2]);
    expect(pricedVocabulary(['export interface StepOut { unit_label: string; quantity: string }'], MEASURED).types.size).toBe(0);
  });

  it('reads the types written by hand and the generated ones, whose descriptions make no type a priced one', () => {
    const hub = mkdtempSync(join(tmpdir(), 'priced-'));
    const write = (path: string, text: string): void => {
      mkdirSync(dirname(join(hub, path)), { recursive: true });
      writeFileSync(join(hub, path), text);
    };
    try {
      write('apps/shop/frontend/operations.ts', 'export interface ByHandOut { price: number; pricing_unit: string }');
      write(
        'frontend/generated/operation-types/bar.ts',
        [
          'export interface DishOut {\n  price: number;\n  /** What it is for. */\n  pricing_unit: string;\n}',
          '/** As pricing_unit says. */\nexport interface HourOut {\n  /** Without a pricing_unit: by the hour. */\n  price: number;\n}',
          'export interface Page_DishOut_ {\n  rows: DishOut[];\n}',
          "declare module '@erplora/ui/sdk' {\n  interface Operations {\n    /** Lists them. */",
          "    'bar.dish.list': { input: Record<string, never>; output: Page_DishOut_ };\n  }\n}",
        ].join('\n'),
      );
      const found = pricedVocabulary(operationSources(hub));
      expect([...found.types].sort()).toEqual(['ByHandOut', 'DishOut', 'Page_DishOut_']);
      const screen = "const page = await call('bar.dish.list');\nconst a = formatMoney(row.price, locale, money);";
      expect(pricesWithoutUnit(screen, 'Planted.ts', found)).toEqual([2]);
    } finally {
      rmSync(hub, { recursive: true });
    }
  });

  it('no screen of base or of an app writes a priced product’s price without what it is for', async () => {
    const found = pricedVocabulary(operationSources());
    expect(found.types.has('ProductOut'), 'the products of Inventory are priced').toBe(true);
    expect(await findingsByApp(hubFrontends({ ui: false }), (text, file) => pricesWithoutUnit(text, file, found)), SAY_THE_UNIT).toEqual({});
  }, NO_CLOCK);

  it('no screen of base or of an app writes a measured line’s quantity without its unit', async () => {
    const found = pricedVocabulary(operationSources(), MEASURED);
    expect(found.types.has('WaitingLineOut'), 'the lines of Online orders, whose operations are one file, are measured').toBe(true);
    expect(await findingsByApp(hubFrontends({ ui: false }), (text, file) => quantitiesWithoutUnit(text, file, found)), SAY_THE_QUANTITY).toEqual({});
  }, NO_CLOCK);
});
