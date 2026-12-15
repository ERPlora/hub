// A product sold by a measure (a kilo, a litre, an hour) is priced for an amount of it, and every screen that writes
// its price says which: «32,00 € / kg». The platform writes it, with `perUnitPrice` around the amount, or with
// `pricePer` beside it (the till's tile shows it as its own chip). Each screen used to write the price its own way,
// and the ones nobody had fixed yet said «32,00 €» for a kilo of prawns (hub#3632, after hub#3312 and hub#3389).
//
// This guard reads base and every app. A file reads priced products when it names a type of an app's
// `operations/` that carries `pricing_unit` (or extends one), or an operation that answers one. In such a file, an
// amount `formatMoney` writes from a `.price` or a `.unit_price`, or in the column of a table keyed `price`, has to
// go through `perUnitPrice`, or the same thing has to say its unit with `pricePer`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, HUB, hubFrontends, linesWhere, templateLinesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const SAY_THE_UNIT =
  "write a product's price with perUnitPrice(formatMoney(…), product, locale) of base/frontend/lib/money.ts " +
  "(«32,00 € / kg»), or show what it is for beside it with pricePer(product, locale)";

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

/** The priced types of `sources` (an operation file's text by path): those that carry `pricing_unit`, and those
 *  made of one; and the operations that answer one of them. */
export function pricedVocabulary(sources: Iterable<string>): PricedVocabulary {
  const types = new Map<string, string>();
  const outputs = new Map<string, string>();
  for (const text of sources) {
    const file = ts.createSourceFile('operations.ts', text, ts.ScriptTarget.Latest, true);
    // Two apps may give one name to their own types: what each says counts.
    for (const [name, body] of declarations(file)) types.set(name, `${types.get(name) ?? ''}\n${body}`);
    for (const [name, output] of operationOutputs(file)) outputs.set(name, output);
  }
  const priced = new Set([...types].filter(([, body]) => /\bpricing_unit\b/.test(body)).map(([name]) => name));
  let grew = true;
  while (grew) {
    const more = [...types].filter(([name, body]) => !priced.has(name) && mentions(body, priced)).map(([name]) => name);
    more.forEach((name) => priced.add(name));
    grew = more.length > 0;
  }
  const operations = new Set([...outputs].filter(([, output]) => mentions(output, priced)).map(([name]) => name));
  return { types: priced, operations };
}

/** The operation files of every app's frontend, as their texts. */
function operationSources(): string[] {
  return readdirSync(join(HUB, 'apps'), { withFileTypes: true }).flatMap((app) => {
    const dir = join(HUB, 'apps', app.name, 'frontend', 'operations');
    try {
      return readdirSync(dir)
        .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
        .map((name) => readFileSync(join(dir, name), 'utf8'));
    } catch {
      return [];
    }
  });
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

/** Whether the `formatMoney` call `node` is the amount `perUnitPrice` writes. */
const wrapped = (node: ts.CallExpression): boolean =>
  ts.isCallExpression(node.parent) && calls(node.parent, 'perUnitPrice') && node.parent.arguments[0] === node;

/** A thing as a component's template names it: its script's `props.product` is `product` there. */
const asTemplate = (thing: string): string => thing.replace(/^props\./, '');

/** What `text` says the unit of with `pricePer(<thing>, …)`, as its template names it. */
function unitsSaid(text: string): Set<string> {
  return new Set([...text.matchAll(/\bpricePer\(\s*([\w$.?]+)/g)].map((match) => asTemplate(match[1])));
}

const TEMPLATE_PRICE = /formatMoney\(\s*([\w$.?]+?)\??\.(?:unit_)?price\b/;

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
  const script = linesWhere(text, name, (node) => {
    if (!calls(node, 'formatMoney') || wrapped(node)) return false;
    const thing = pricedThing(node);
    return thing !== undefined && !said.has(asTemplate(thing)) && readsPricedProducts(scopeOf(node), vocabulary);
  });
  const template = templateLinesWhere(text, name, (line) => {
    const thing = TEMPLATE_PRICE.exec(line)?.[1];
    return thing !== undefined && !line.includes('perUnitPrice(') && !said.has(thing);
  });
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

  it('no screen of base or of an app writes a priced product’s price without what it is for', async () => {
    const found = pricedVocabulary(operationSources());
    expect(found.types.has('ProductOut'), 'the products of Inventory are priced').toBe(true);
    expect(await findingsByApp(hubFrontends({ ui: false }), (text, file) => pricesWithoutUnit(text, file, found)), SAY_THE_UNIT).toEqual({});
  }, NO_CLOCK);
});
