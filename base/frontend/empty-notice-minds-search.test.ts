// A list's own empty notice (the `#empty` slot of a `DataTable`) takes the place of the table's, the one that tells a
// search or a filter hiding every row from a list with nothing in it. With a fixed text it told a zone without tables
// «No tables yet». This guard reads every component of the Hub with a table that can be searched or filtered and its own
// `#empty` slot, and the slot has to read what narrows the rows (the table's `filtered`, the search typed, the filters
// set), in its template or through the component's own bindings.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { expressionOf } from './__tests__/table-slots';
import { ATTRIBUTE, DIRECTIVE, elements, INTERPOLATION, type TemplateNode, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const NARROWING_PROPS = new Set(['searchable', 'search-keys', 'searchKeys', 'search', 'filters', 'filter-fields', 'filterFields', 'screen-filters', 'screenFilters']);
const NARROWING_EVENTS = new Set(['update:search', 'update:filters', 'filters-change']);
/** What decides what an element of the notice says or whether it is there, and what it offers (to clear the filters). */
const DECIDING = new Set(['bind', 'if', 'else-if', 'show', 'text', 'on']);
/** A name that stands for the narrowing: `filtered`, the search typed, the filters set, `noMatches`. */
const NARROWED = /filter|search|match|narrow/i;

/** The names `node` reads: no type, and no key of an object it writes. */
function namesRead(node: ts.Node, into: string[] = []): string[] {
  if (ts.isTypeNode(node)) return into;
  if (ts.isIdentifier(node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) into.push(node.text);
  ts.forEachChild(node, (child) => void namesRead(child, into));
  return into;
}

function boundNames(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) => (ts.isOmittedExpression(element) ? [] : boundNames(element.name)));
}

/** The names a top-level statement binds, each with what it is made of: a `const`, or a function's body. */
function bound(statement: ts.Statement): [string, ts.Node][] {
  if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) return [[statement.name.text, statement.body]];
  if (!ts.isVariableStatement(statement)) return [];
  return statement.declarationList.declarations.flatMap(({ name, initializer }) =>
    initializer ? boundNames(name).map((each): [string, ts.Node] => [each, initializer]) : [],
  );
}

/** What each top-level binding of the component's code is made of. */
function bindings(text: string, name: string): Map<string, ts.Node> {
  return new Map(
    scriptBlocks(text, name).flatMap(({ code }) => ts.createSourceFile(`${name}.ts`, code, ts.ScriptTarget.Latest, true).statements.flatMap(bound)),
  );
}

/** Whether the component's code gives a column a filter of its own (`filter: { … }`). */
function columnFilters(text: string, name: string): boolean {
  return scriptBlocks(text, name).some(({ code }) => {
    let found = false;
    const visit = (node: ts.Node): void => {
      if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === 'filter') found = true;
      if (!found) ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(`${name}.ts`, code, ts.ScriptTarget.Latest, true));
    return found;
  });
}

const isEmptySlot = (node: TemplateNode): boolean =>
  node.tag === 'template' && (node.props ?? []).some((prop) => prop.name === 'slot' && prop.arg?.content === 'empty');

function narrowable(table: TemplateNode, filteredColumns: boolean): boolean {
  return (
    filteredColumns ||
    (table.props ?? []).some((prop) => {
      if (prop.type === ATTRIBUTE) return NARROWING_PROPS.has(prop.name);
      const argument = prop.arg?.content ?? '';
      if (prop.name === 'on') return NARROWING_EVENTS.has(argument);
      return ['bind', 'model'].includes(prop.name) && NARROWING_PROPS.has(argument);
    })
  );
}

/** The expressions that decide what the notice under `slot` says: its bindings, its conditions and what it paints. */
function deciding(slot: TemplateNode): ts.Expression[] {
  const parse = (content: string): ts.Expression[] => expressionOf({ content: { content } } as unknown as TemplateNode);
  const fromProps = [...elements(slot)].flatMap((node) =>
    (node.props ?? []).filter((prop) => prop.type === DIRECTIVE && DECIDING.has(prop.name) && prop.exp).flatMap((prop) => parse(prop.exp?.content ?? '')),
  );
  const painted = (node: TemplateNode): ts.Expression[] => [
    ...(node.type === INTERPOLATION ? expressionOf(node) : []),
    ...(node.children ?? []).flatMap(painted),
  ];
  return [...fromProps, ...painted(slot)];
}

/** In the browser's own search and filters, rows given to the table and none on screen are rows hidden by them: the
 *  name the table's `:rows` reads stands for the narrowing too. A server's table gets only the page it shows. */
function clientRows(table: TemplateNode): string | undefined {
  const own = table.props ?? [];
  if (own.some((prop) => prop.name === 'server-side' || prop.arg?.content === 'server-side')) return undefined;
  const rows = own.find((prop) => prop.type === DIRECTIVE && prop.name === 'bind' && prop.arg?.content === 'rows');
  return rows ? expressionOf({ content: { content: rows.exp?.content ?? '' } } as unknown as TemplateNode).flatMap((it) => namesRead(it))[0] : undefined;
}

/** Whether the notice reads the narrowing, by its name or through a binding of the component that does. */
function mindsNarrowing(slot: TemplateNode, made: Map<string, ts.Node>, rows: string | undefined): boolean {
  const pending = deciding(slot).flatMap((expression) => namesRead(expression));
  const seen = new Set<string>();
  while (pending.length) {
    const name = pending.pop() as string;
    if (NARROWED.test(name) || name === rows) return true;
    const source = made.get(name);
    if (seen.has(name) || !source) continue;
    seen.add(name);
    pending.push(...namesRead(source));
  }
  return false;
}

/** The lines of `text` (the file `name`, a `.vue`) where a table that can be narrowed opens an empty notice of its own
 *  that says the same with a search or a filter on as with nothing in the list. */
export function blindEmptyNotices(text: string, name: string): number[] {
  const root = name.endsWith('.vue') ? templateRoot(text, name) : undefined;
  if (!root) return [];
  const filteredColumns = columnFilters(text, name);
  const made = bindings(text, name);
  return [...elements(root)]
    .filter((node) => node.tag === 'DataTable' && narrowable(node, filteredColumns))
    .flatMap((table) => (table.children ?? []).filter((child) => isEmptySlot(child) && !mindsNarrowing(child, made, clientRows(table))))
    .map((slot) => slot.loc.start.line);
}

const table = (attributes: string, slot: string, script = ''): string =>
  ['<template>', `  <DataTable ${attributes}>`, '    <template #empty>', slot, '    </template>', '  </DataTable>', '</template>', `<script setup lang="ts">${script}</script>`].join('\n');

describe('guardrail: a list’s own empty notice tells a search or a filter without matches (empty-notice-minds-search)', () => {
  it('counts a fixed notice of a table that can be searched or filtered, at the line of its slot', () => {
    const fixed = '<EmptyState :heading="$t(\'list.empty\')" />';
    for (const attributes of [
      'searchable',
      ':search-keys="[\'name\']"',
      'v-model:search="table.search.value"',
      ':filters="filters"',
      'v-model:filters="filters"',
      ':filter-fields="fields"',
      ':screen-filters="screen"',
      '@filters-change="onFilters"',
      '@update:search="typed = $event"',
      '@update:filters="onFilters"',
    ]) {
      expect(blindEmptyNotices(table(attributes, fixed), 'List.vue'), attributes).toEqual([3]);
    }
    const ownText = '<EmptyState :heading="emptyMessage ?? $t(\'list.empty\')">{{ $t(\'list.noMatches\') }}</EmptyState>';
    expect(blindEmptyNotices(table('searchable', ownText), 'List.vue')).toEqual([3]);
    const columns = "\nconst columns = [{ key: 'zone', filter: { type: 'select' } }];\n";
    expect(blindEmptyNotices(table(':columns="columns"', fixed, columns), 'List.vue')).toEqual([3]);
  });

  it('lets through a notice that reads the narrowing, and a table nothing narrows', () => {
    const minds = [
      '<EmptyState :heading="table.filtered.value ? $t(\'a\') : $t(\'b\')" />',
      '<EmptyState :heading="props.filtered || search.trim() ? $t(\'a\') : $t(\'b\')" />',
      '<EmptyState v-if="noMatches" :heading="$t(\'a\')" /><EmptyState v-else :heading="$t(\'b\')" />',
      '<EmptyState :heading="$t(\'b\')"><p v-show="narrowed">{{ $t(\'a\') }}</p></EmptyState>',
      '<EmptyState :heading="$t(\'b\')">{{ searchText ? $t(\'a\') : \'\' }}</EmptyState>',
    ];
    for (const slot of minds) expect(blindEmptyNotices(table('searchable', slot), 'List.vue'), slot).toEqual([]);
    const fixed = '<EmptyState :heading="$t(\'list.empty\')" />';
    const clears = '<EmptyState :heading="$t(\'list.noMatch\')"><IonButton @click="clearFilters">{{ $t(\'list.clear\') }}</IonButton></EmptyState>';
    expect(blindEmptyNotices(table('searchable', clears), 'List.vue')).toEqual([]);
    const hidden = '<EmptyState :heading="apps.length ? $t(\'a\') : $t(\'b\')" />';
    expect(blindEmptyNotices(table('searchable :rows="apps"', hidden), 'List.vue')).toEqual([]);
    expect(blindEmptyNotices(table('searchable server-side :rows="apps"', hidden), 'List.vue')).toEqual([3]);
    expect(blindEmptyNotices(table('searchable :server-side="true" :rows="apps"', hidden), 'List.vue')).toEqual([3]);
    expect(blindEmptyNotices(table('searchable :rows="list"', hidden), 'List.vue')).toEqual([3]);
    const leaves = '<EmptyState :heading="$t(\'list.empty\')"><IonButton @click="router.push(TABLES)" /></EmptyState>';
    expect(blindEmptyNotices(table('searchable', leaves), 'List.vue')).toEqual([3]);
    expect(blindEmptyNotices(table(':rows="rows" :columns="columns"', fixed), 'List.vue')).toEqual([]);
    expect(blindEmptyNotices(table('searchable', fixed), 'list.ts')).toEqual([]);
  });

  it('follows the component’s own bindings, never a type or the key of an object', () => {
    const slot = '<EmptyState :heading="heading" />';
    const through = [
      '\nconst table = useServerTable({ sort: \'name\' });\nconst heading = computed(() => (table.filtered.value ? t(\'a\') : t(\'b\')));\n',
      '\nconst shown = computed(() => search.value.trim() !== \'\');\nconst heading = computed(() => (shown.value ? t(\'a\') : t(\'b\')));\n',
      '\nfunction heading() { return Object.keys(filters.value).length ? t(\'a\') : t(\'b\'); }\n',
      '\nconst { noMatches: heading } = useMatches();\n',
      '\nconst [heading] = useMatches(noMatches);\n',
    ];
    for (const script of through) expect(blindEmptyNotices(table('searchable', slot, script), 'List.vue'), script).toEqual([]);
    const blind = [
      '\nconst heading = computed(() => t(\'list.noMatches\'));\n',
      '\nconst heading = computed<{ filtered: boolean }>(() => t(\'b\'));\n',
      '\nconst heading = withDefaults(defineProps<{ filtered?: boolean }>(), { filtered: false });\n',
      '\nconst heading = computed(() => (heading.value ? t(\'a\') : t(\'b\')));\n',
    ];
    for (const script of blind) expect(blindEmptyNotices(table('searchable', slot, script), 'List.vue'), script).toEqual([3]);
  });

  it('reads only the table’s own empty notice, not one of a table inside it nor another slot', () => {
    const nested = [
      '<template>',
      '  <DataTable searchable>',
      '    <template #empty><EmptyState :heading="table.filtered.value ? $t(\'a\') : $t(\'b\')" /></template>',
      '    <template #cell-name><DataTable :rows="rows"><template #empty><EmptyState :heading="$t(\'c\')" /></template></DataTable></template>',
      '    <template #toolbar><EmptyState :heading="$t(\'d\')" /></template>',
      '  </DataTable>',
      '</template>',
    ].join('\n');
    expect(blindEmptyNotices(nested, 'List.vue')).toEqual([]);
  });

  it('no table of the Hub that can be searched or filtered paints the same empty notice for a search without matches', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), blindEmptyNotices)).flat();
    expect(found, 'with a search or a filter on, say that nothing matches (useServerTable’s `filtered`, the search typed or the filters set); keep the empty text for a list with nothing in it').toEqual([]);
  }, NO_CLOCK);

  it('reads the tables that tell a search without matches: the scan is not blind', async () => {
    const minding = (text: string, file: string): number[] => {
      const root = file.endsWith('.vue') ? templateRoot(text, file) : undefined;
      return root && blindEmptyNotices(text, file).length === 0 ? [...elements(root)].filter(isEmptySlot).map((slot) => slot.loc.start.line) : [];
    };
    const tables = Object.values(await findingsByApp(hubFrontends({ ui: false }), minding)).flat();
    expect(tables.length, 'the scan reads no list with its own empty notice').toBeGreaterThanOrEqual(40);
  }, NO_CLOCK);
});
