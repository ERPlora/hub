// @vitest-environment node
// Guardrail of the identifiers on screen: a record is shown by what a person knows it by (a sale by its number, a check
// by its table or title, a customer by her name), never by its internal id, which nobody can read, tell apart or look
// up anywhere (hub#2334, hub#2351, hub#3327: «Sale: 01a209b7-…», «Order 47e78293»). Every screen of base and of the apps
// is read for the four ways an id reaches it: a catalogue message that takes an id as its value («Order {id}»); a
// template that paints an id field, in its text or in a tooltip or label a person reads (`{{ row.sale_id }}`,
// `:title="row.order_id"`); a script that hands one to a message or a table cell (`t('…', { id: row.order_id })`,
// `format: (_, row) => row.sale_id`), or shows it when the name is missing (`row.customer_name ?? row.customer_id`); and
// a table column keyed on an id that does not format it. A tax id is the number the law puts on a document: not an
// internal one. What shows an id on purpose is listed below with its reason, each finding by its text; a listed
// finding the tree no longer has leaves the list.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse } from 'vue/compiler-sfc';

import { frontendFiles, HUB_DIR } from './__tests__/frontend-files';

/** A field that holds an id: `id`, `sale_id`, `orderId`. */
const ID_FIELD = /(?:^|[.?])(?:id|[A-Za-z0-9]+_id|[a-z][A-Za-z0-9]*Id)$/;
/** A tax id: the number a document carries by law, shown on purpose. */
const TAX_ID = /tax_?[iI]d$/i;
/** A window's refusals by field (`fieldErrors.staff_id`): the words of a refusal, not an id. */
const REFUSALS = /^\w*[eE]rrors\b/;
/** A function that turns an id into a piece of it (`shortId(row.order_id)`): its name says so. */
const ID_PIECE = /^\w*(?:Id|Uuid|uuid)\w*\((.*)\)$/;
/** A catalogue placeholder naming an id: `{id}`, `{orderId}`, `{sale_id}`. */
const ID_PLACEHOLDER = /\{\s*(id|[A-Za-z0-9]+_id|[a-z][A-Za-z0-9]*Id)\s*\}/g;
/** A name that falls back to an id when it is missing. */
const NAME_OR_ID = /\b[\w.?]*[nN]ame\s*\?\?\s*([\w.?]+)/g;
/** A translation call with its values: `t('key', {`, `$t("key", {`. */
const TRANSLATION_WITH_VALUES = /(?<![\w.])\$?t\(\s*(['"`])[^'"`]*\1\s*,\s*\{/g;
/** A table column, one object literal with its `key` (a filter's carries a `type`). */
const COLUMN = /\{[^{}]*\bkey:\s*'([^']+)'[^{}]*\}/g;
/** The bound props a person reads: a tooltip, a spoken label and the texts a component paints. */
const READ_PROPS = new Set(
  ['title', 'aria-label', 'label', 'heading', 'header', 'subheader', 'subtitle', 'placeholder', 'message', 'text', 'description', 'hint', 'helper-text', 'error-text', 'alt'].flatMap(
    (name) => [name, name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())],
  ),
);

/** Shown on purpose, each finding by its text, with why. */
const ON_PURPOSE: Readonly<Record<string, string>> = Object.fromEntries([
  // A voucher whose card was deleted or anonymised has no name left (every role that sees vouchers sees customers):
  // Services tells it by the card's reference, the one thing that matches it between «Vouchers without a customer»,
  // «Sold vouchers», its movements and its windows (SERVICE-F29, SERVICE-F30).
  ...[
    'apps/service/frontend/components/OrphansSheet.vue: column customer_id',
    'apps/service/frontend/components/GrantsSheet.vue: message value row.customer_id',
    'apps/service/frontend/locale/en.json: message service.grants.customerRef {id}',
    'apps/service/frontend/locale/es.json: message service.grants.customerRef {id}',
    'apps/service/frontend/components/MovementsSheet.vue: text row.customer_name ?? row.customer_id',
    'apps/service/frontend/components/MovementsSheet.vue: name or id row.customer_id',
    'apps/service/frontend/components/GrantAdjustModal.vue: name or id props.grant?.customer_id',
    'apps/service/frontend/components/GrantRedeemModal.vue: message value props.grant.customer_name ?? props.grant.customer_id',
    'apps/service/frontend/components/GrantRedeemModal.vue: name or id props.grant.customer_id',
    'apps/service/frontend/components/GrantVoidModal.vue: message value props.grant.customer_name ?? props.grant.customer_id',
    'apps/service/frontend/components/GrantVoidModal.vue: name or id props.grant.customer_id',
  ].map((finding) => [finding, 'SERVICE-F30']),
  // An API key may still reach an app the business no longer has: its id, a word like «cash_register», is all that is
  // left to tell which.
  ['base/frontend/components/ApiKeysPanel.vue: name or id id', 'an app no longer in the business'],
]);

/** Whether what an expression gives, its last alternative after `??` or `||`, is an id or a piece of one. */
function isId(expression: string): boolean {
  const last = expression.trim().split(/\?\?|\|\|/).at(-1)?.trim() ?? '';
  const piece = ID_PIECE.exec(last);
  if (piece) return piece[1].split(',').some((argument) => isId(argument));
  return ID_FIELD.test(last) && !TAX_ID.test(last) && !REFUSALS.test(last);
}

/** The text between the brace at `open` and its closing one. */
function braced(text: string, open: number): string {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i);
  }
  return text.slice(open + 1);
}

/** The values of an object literal's text, split at its top-level commas (`a: x, b: f(y, z)` → `x`, `f(y, z)`). */
function values(objectText: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= objectText.length; i++) {
    const char = objectText[i];
    if (char === '(' || char === '[' || char === '{') depth++;
    if (char === ')' || char === ']' || char === '}') depth--;
    if (i === objectText.length || (char === ',' && depth === 0)) {
      const part = objectText.slice(start, i);
      const colon = part.indexOf(':');
      parts.push((colon >= 0 ? part.slice(colon + 1) : part).trim());
      start = i + 1;
    }
  }
  return parts.filter(Boolean);
}

/** What a script (or a template's text) hands to a message, a cell or a fallback that is an id. */
export function idsInCode(text: string): string[] {
  const found: string[] = [];
  for (const call of text.matchAll(TRANSLATION_WITH_VALUES)) {
    const open = call.index + call[0].length - 1;
    for (const value of values(braced(text, open))) if (isId(value)) found.push(`message value ${value}`);
  }
  for (const fallback of text.matchAll(NAME_OR_ID)) if (isId(fallback[1])) found.push(`name or id ${fallback[1]}`);
  for (const format of text.matchAll(/\bformat:\s*\([^)]*\)\s*=>\s*([\w.?]+)\s*[,}\n]/g)) {
    if (isId(format[1])) found.push(`cell ${format[1]}`);
  }
  for (const column of text.matchAll(COLUMN)) {
    const painted = /\blabel:/.test(column[0]) && !/\b(format|cell|identity|toggle|type):/.test(column[0]);
    if (painted && isId(column[1])) found.push(`column ${column[1]}`);
  }
  return found;
}

interface TemplateNode {
  type: number;
  tag?: string;
  children?: TemplateNode[];
  content?: { content?: string };
  props?: Array<{ type: number; name: string; arg?: { content?: string }; exp?: { content?: string } }>;
}

type TemplateProp = NonNullable<TemplateNode['props']>[number];

/** A bound prop a person reads that gives an id (`:title="row.order_id"`), said as `:<prop> <expression>`. */
function readId(prop: TemplateProp): string | undefined {
  const name = prop.arg?.content ?? '';
  const expression = prop.exp?.content?.trim() ?? '';
  const read = prop.type === 7 && prop.name === 'bind' && READ_PROPS.has(name);
  return read && isId(expression) ? `:${name} ${expression}` : undefined;
}

/** An interpolation that paints an id (`{{ row.sale_id }}`), said as `text <expression>`. */
function textId(node: TemplateNode): string | undefined {
  const expression = node.content?.content?.trim() ?? '';
  return node.type === 5 && isId(expression) ? `text ${expression}` : undefined;
}

/** What a template paints that is an id: an interpolation, or a bound prop a person reads. */
export function idsInTemplate(template: string): string[] {
  const found: string[] = [];
  const walk = (nodes: TemplateNode[] = []) => {
    for (const node of nodes) {
      found.push(...[textId(node), ...(node.props ?? []).map(readId)].filter((said): said is string => !!said));
      walk(node.children);
    }
  };
  const { descriptor } = parse(`<template>${template}</template>`);
  walk((descriptor.template?.ast?.children ?? []) as TemplateNode[]);
  return found;
}

/** The ids a catalogue's messages take as their values, by the message's key; a tax id's message aside. */
export function idsInCatalogue(json: string): string[] {
  const found: string[] = [];
  const walk = (node: unknown, path: string) => {
    if (typeof node === 'string') {
      for (const match of node.matchAll(ID_PLACEHOLDER)) {
        if (!TAX_ID.test(match[1]) && !TAX_ID.test(path.split('.').at(-1) ?? '')) found.push(`message ${path} {${match[1]}}`);
      }
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) walk(value, path ? `${path}.${key}` : key);
    }
  };
  walk(JSON.parse(json), '');
  return found;
}

/** What the SPA paints: base's frontend and every app's, their pages for visitors included; no tests, no types. */
function sources(): string[] {
  return frontendFiles()
    .filter((file) => /\.(vue|ts)$|locale\/(en|es)\.json$/.test(file) && !/\.(test|spec)\.ts$|\.d\.ts$/.test(file))
    .filter((file) => !/(__tests__|testing|generated|node_modules)\//.test(file));
}

/** Every id the hub's screens show, as `<file>: <what>`. */
function idsOnScreen(): string[] {
  return sources().flatMap((file) => {
    const text = readFileSync(join(HUB_DIR, file), 'utf8');
    if (file.endsWith('.json')) return idsInCatalogue(text).map((what) => `${file}: ${what}`);
    if (!file.endsWith('.vue')) return idsInCode(text).map((what) => `${file}: ${what}`);
    const { descriptor } = parse(text);
    const template = descriptor.template?.content ?? '';
    const code = [descriptor.script?.content, descriptor.scriptSetup?.content, template].filter(Boolean).join('\n');
    return [...idsInTemplate(template), ...idsInCode(code)].map((what) => `${file}: ${what}`);
  });
}

// ── The real tree ───────────────────────────────────────────────────────────────────────────────────────────────────

describe('the hub’s screens say a record by what a person knows it by, never by its internal id', () => {
  const found = idsOnScreen();

  it('reads every screen of base and of the apps', () => {
    expect(sources().filter((file) => file.endsWith('.vue')).length).toBeGreaterThan(500);
  });

  it('no screen shows an id but those listed on purpose', () => {
    expect([...new Set(found)].filter((finding) => !(finding in ON_PURPOSE))).toEqual([]);
  });

  it('every one listed on purpose is still in the tree: a fixed one leaves the list', () => {
    expect(Object.keys(ON_PURPOSE).filter((finding) => !found.includes(finding))).toEqual([]);
  });
});

// ── What it catches ─────────────────────────────────────────────────────────────────────────────────────────────────

describe('what the guardrail catches', () => {
  it('a message that takes an id as its value, a tax id aside', () => {
    expect(idsInCatalogue('{"orders": {"order": "Order {id}"}, "sale": "Sale: {sale_id}", "who": "{customerId}"}')).toEqual([
      'message orders.order {id}',
      'message sale {sale_id}',
      'message who {customerId}',
    ]);
    expect(idsInCatalogue('{"nif": "NIF: {taxId}", "taxId": "Tax ID: {id}", "name": "Order {name}", "n": "{count} orders"}')).toEqual([]);
  });

  it('a template that paints an id in its text, its tooltip or a label a person reads', () => {
    expect(idsInTemplate('<span :title="row.order_id">{{ row.sale_id }}</span>')).toEqual([':title row.order_id', 'text row.sale_id']);
    expect(idsInTemplate('<p>{{ row.customer_name ?? row.customer_id }}</p><x-card :heading="item.id" />')).toEqual([
      'text row.customer_name ?? row.customer_id',
      ':heading item.id',
    ]);
  });

  it('not an id used where nobody reads it, nor a tax id, nor a name', () => {
    expect(idsInTemplate('<x-row :key="row.id" :data-testid="`row-${row.id}`" :value="opt.id" @click="open(row.id)">{{ row.name }}</x-row>')).toEqual([]);
    expect(idsInTemplate('<span>{{ card.customer_tax_id }}</span><x-field :error-text="fieldErrors.staff_id" />')).toEqual([]);
    expect(idsInTemplate('<b>{{ heading(group.id) }}</b><i>{{ countOf(choice, option.id) }}</i>')).toEqual([]);
  });

  it('a script that hands an id to a message, a cell or a missing name', () => {
    expect(idsInCode("t('customer.orders.order', { id: shortId(row.order_id) })")).toEqual(['message value shortId(row.order_id)']);
    expect(idsInCode("t('x.redeem', { customer: g.customer_name ?? g.customer_id, package: g.package_name })")).toEqual([
      'message value g.customer_name ?? g.customer_id',
      'name or id g.customer_id',
    ]);
    expect(idsInCode('format: (_, row) => row.sale_id,')).toEqual(['cell row.sale_id']);
    expect(idsInCode("{ key: 'customer_id', label: t('x'), priority: 4 }")).toEqual(['column customer_id']);
    expect(idsInTemplate('<span>{{ shortId(row.order_id) }}</span>')).toEqual(['text shortId(row.order_id)']);
  });

  it('not an id a column formats, a name, nor a message value that is not an id', () => {
    expect(idsInCode("{ key: 'order_id', label: t('x'), format: (_, row) => row.name }")).toEqual([]);
    expect(idsInCode("t('x.sale', { number: row.sale_number, count: rows.length })")).toEqual([]);
    expect(idsInCode('const id = order.value?.id ?? check.id.value;')).toEqual([]);
    expect(idsInCode("{ key: 'customer_id', type: 'lookup', label: t('x'), load: customers }")).toEqual([]);
  });
});
