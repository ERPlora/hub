// The file of a list says in each cell what its table shows. The server writes it from the fields of the list's rows,
// never from what a cell paints, so a column that is no field of them is left out of the file (Time clock › Records
// downloaded with no «Location»), and one whose value is missing comes empty where the screen says «Unassigned» (a tip
// to nobody). So in every table that downloads, each column is a field of its rows (its `key`, or the one `exportKey`
// names), and one that says something in the place of a missing value gives the file the same words: `exportOptions`
// with the text of `value: ''`, or a field the server already writes in words. A column the file writes in the words of
// a closed list (a status) paints the field the file writes and works it out from no other: an overdue invoice painted
// «Overdue» from two fields of its row (its status and whether it is overdue) was «Issued» in the file, which writes one.
import { dirname, resolve } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { flatten } from './__tests__/app-catalogues';
import { keyedBy, keyedByFormat, keyTemplate, rowIn, type Scope, said, saidByFormat, scopeOf, standsInForNothing } from './__tests__/cell-words';
import { frontendSources, HUB, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { rowFields } from './__tests__/row-types';
import { type Column, columnsOf, downloads, filterOf, textOf } from './__tests__/table-columns';
import { DIRECTIVE, elements, INTERPOLATION, templateRoot, type TemplateNode } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';
import { readTexts } from '../../vitest.offload';

/** The columns the file leaves out on purpose, by component and key, each with why. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  'apps/staff/frontend/pages/MembersPage.vue hourly_rate':
    'What each person is paid is no field of the team’s list: it is read apart, with its own permission.',
  'apps/staff/frontend/pages/TimeOffPage.vue reason':
    'Only in «My requests», which reads the person’s own requests and offers no download.',
};

/** Whether the file already has the words of `column`: those of an empty value, a field of the server's own for it, or a
 *  closed list of codes, which is never empty. */
function sayTheFile(column: Column): boolean {
  const own = textOf(column.props.get('exportKey'));
  if (own && !own.includes('.')) return true;
  // What the platform did, which the server writes in the file in the same words (`base/who_acted.py`).
  if (/\bwhoDidIt\(/.test(column.props.get('format')?.getText() ?? '')) return true;
  if (/value:\s*''/.test(column.props.get('exportOptions')?.getText() ?? '')) return true;
  const filter = filterOf(column);
  return textOf(filter.get('type')) === 'select' && !filter.has('key');
}

const has = (node: TemplateNode, directive: string): boolean => (node.props ?? []).some((prop) => prop.name === directive);

function expressionOf(node: TemplateNode): ts.Expression[] {
  const { content } = node.content as unknown as { content: string };
  const [statement] = ts.createSourceFile('cell.ts', `(${content});`, ts.ScriptTarget.Latest, true).statements;
  return statement && ts.isExpressionStatement(statement) ? [statement.expression] : [];
}

function painted(node: TemplateNode): ts.Expression[] {
  return [...(node.type === INTERPOLATION ? expressionOf(node) : []), ...(node.children ?? []).flatMap(painted)];
}

/** Whether the slot `name` of a component's table says something where the row holds no value: an expression that does,
 *  or a `v-else` of words only (what an `if` paints beside the value is no stand-in for it). */
function slotStandsIn(root: TemplateNode | undefined, name: string, scope: Scope): boolean {
  const slots = [...(root ? elements(root) : [])].filter(
    (node) => node.tag === 'template' && (node.props ?? []).some((prop) => prop.name === 'slot' && prop.arg?.content === name),
  );
  const outcomes = (node: TemplateNode) => painted(node).map((expression) => said(expression, scope));
  return slots.some((slot) => {
    const inSlot = outcomes(slot);
    const otherwise = [...elements(slot)].filter((node) => has(node, 'else')).some((node) => outcomes(node).flat().includes('words') && !outcomes(node).flat().includes('value'));
    return inSlot.some(standsInForNothing) || (otherwise && inSlot.flat().includes('value'));
  });
}

/** How the catalogue keys of a closed list's words start (`invoice.status.`), when its options name them in place. */
function wordsHead(column: Column): string | undefined {
  const options = column.props.get('exportOptions') ?? filterOf(column).get('options');
  let head: string | undefined;
  const visit = (node: ts.Node): void => {
    head ??= keyTemplate(node)?.head.text;
    if (head === undefined) ts.forEachChild(node, visit);
  };
  if (options) visit(options);
  return head;
}

/** Whether the file writes `column` in the words of a closed list of codes: its select filter's, or `exportOptions` that
 *  name each code (`t(`expense.bank.${…}`)`), not only the words of an empty value. */
function closedList(column: Column): boolean {
  const filter = filterOf(column);
  if (textOf(filter.get('type')) === 'select' && !filter.has('key')) return true;
  return column.props.has('exportOptions') && wordsHead(column) !== undefined;
}

/** The words a person reads of an element: what it paints and the texts it is bound. */
const WORDS = new Set(['label', 'title', 'aria-label', 'text']);

function boundWords(node: TemplateNode): ts.Expression[] {
  return (node.props ?? [])
    .filter((prop) => prop.type === DIRECTIVE && prop.name === 'bind' && WORDS.has(prop.arg?.content ?? ''))
    .flatMap((prop) => expressionOf({ content: { content: prop.exp?.content ?? '' } } as unknown as TemplateNode));
}

/** The fields of its row the slot `name` of a component's table picks the words of a closed list by (`head`). */
function slotReads(root: TemplateNode | undefined, name: string, scope: Scope, head: string | undefined): string[] {
  const slots = [...(root ? elements(root) : [])].filter(
    (node) => node.tag === 'template' && (node.props ?? []).some((prop) => prop.name === 'slot' && prop.arg?.content === name),
  );
  const words = slots.flatMap((slot) => [...painted(slot), ...[...elements(slot)].flatMap(boundWords)]);
  return [...new Set(words.flatMap((expression) => keyedBy(expression, rowIn('row', scope), head)))];
}

/** Where the columns of a table are read: its template's slots and its component's script (`slots`), the code their
 *  `format` is written in (`formats`: the component's, or the module's it takes them from) and the fields of its rows. */
interface ColumnsIn {
  root: TemplateNode | undefined;
  slots: Scope;
  formats: Scope;
  fields: ReadonlySet<string>;
}

/** What the table of a closed list paints its words from, in its cell and in its text, beside the field `written` the
 *  file writes. */
function paintedFromOthers(column: Column, written: string, where: ColumnsIn): string[] {
  if (!closedList(column)) return [];
  const cell = textOf(column.props.get('cell'));
  const format = column.props.get('format');
  const head = wordsHead(column);
  const reads = [...(cell ? slotReads(where.root, cell, where.slots, head) : []), ...(format ? keyedByFormat(format, where.formats, head) : [])];
  return [...new Set(reads)].filter((field) => field !== written);
}

/** Why the file would leave `column` out or write it empty, if it would. */
function holeOf(column: Column, where: ColumnsIn): string | undefined {
  const written = (textOf(column.props.get('exportKey')) ?? column.key).split('.')[0];
  if (!where.fields.has(written)) return 'no field of its rows';
  const others = paintedFromOthers(column, written, where);
  if (others.length) return `another value in the file, painted from ${others.join(', ')}`;
  if (sayTheFile(column)) return undefined;
  const cell = textOf(column.props.get('cell'));
  const format = column.props.get('format');
  const standsIn = cell ? slotStandsIn(where.root, cell, where.slots) : !!format && standsInForNothing(saidByFormat(format, where.formats));
  return standsIn ? 'empty in the file' : undefined;
}

/** A module of the component's own frontend its table takes columns from (`useOrderColumns`): its path, its text and the
 *  fields of the rows of those columns. */
interface Imported {
  path: string;
  text: string;
  fields: ReadonlySet<string>;
}

/** The `.ts` modules the component `path`, of script `text`, imports by a relative path. */
function relativeImports(text: string, path: string): string[] {
  const code = scriptBlocks(text, path).map((block) => block.code).join('\n');
  const file = ts.createSourceFile('imports.ts', code, ts.ScriptTarget.Latest, true);
  return file.statements.flatMap((statement) =>
    ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text.startsWith('.')
      ? [`${resolve(dirname(path), statement.moduleSpecifier.text)}.ts`]
      : [],
  );
}

/** The modules of `sources` (path → text) that the component `path`, of script `text`, imports by a relative path and
 *  that write a table's columns; `fields` are the fields of the rows of each module's columns. */
function importedColumns(text: string, path: string, sources: ReadonlyMap<string, string>, fields: ReadonlyMap<string, ReadonlySet<string>>): Imported[] {
  return relativeImports(text, path).flatMap((module) => {
    const written = sources.get(module);
    return written?.includes('DataTableColumn') ? [{ path: module, text: written, fields: fields.get(module) ?? new Set<string>() }] : [];
  });
}

/** The columns of `text` (the component `path`) the file would leave out or write empty, as `<line> <key>: <why>`, and
 *  those of the modules it takes columns from (`imported`), as `<module>:<line> <key>: <why>`. `fields` are those of its
 *  rows. */
function holes(text: string, path: string, fields: ReadonlySet<string>, words: Scope['text'], imported: readonly Imported[] = []): string[] {
  const [{ code, offset }] = scriptBlocks(text, path);
  const scope = scopeOf(path, code, words);
  const root = templateRoot(text, path);
  const found = (columns: Column[], where: ColumnsIn, at: (column: Column) => string) =>
    columns.flatMap((column) => {
      const hole = holeOf(column, where);
      return hole ? [`${at(column)} ${column.key}: ${hole}`] : [];
    });
  return [
    ...found(columnsOf(scope.file), { root, slots: scope, formats: scope, fields }, (column) => `${column.line + offset}`),
    ...imported.flatMap((module) => {
      const formats = scopeOf(module.path, module.text, words);
      const named = module.path.slice(HUB.length + 1);
      return found(columnsOf(formats.file), { root, slots: scope, formats, fields: module.fields }, (column) => `${named}:${column.line}`);
    }),
  ];
}

describe('guardrail: the file of a list says in each cell what its table shows', () => {
  const page = [
    '<script setup lang="ts">',
    "import type { DataTableColumn } from '@erplora/ui/components';",
    "interface Tip { id: string; person: string; group_id: string | null; group: string; table: string; run: { at: string } | null; note: string }",
    "const nameOf = (row: Tip): string => row.person || t('tip.nobody');",
    'function groupOf(row: Tip): string {',
    "  if (!row.group_id) return t('tip.everybody');",
    '  return row.group;',
    '}',
    'const columns = computed<DataTableColumn<Tip>[]>(() => [',
    "  { key: 'place', label: 'Place', format: (_, row) => row.note },",
    "  { key: 'person', label: 'For', format: (_, row) => nameOf(row) },",
    "  { key: 'group', label: 'Group', format: (_, row) => groupOf(row), filter: { type: 'select', key: 'group_id', options } },",
    "  { key: 'table', label: 'Table', format: (_, row) => row.table ?? row.note },",
    "  { key: 'last', exportKey: 'run.at', label: 'Last', cell: 'last' },",
    "  { key: 'person', label: 'For', format: (_, row) => nameOf(row), exportOptions: [{ value: '', label: t('tip.nobody') }] },",
    "  { key: 'shown', exportKey: 'group', label: 'Group', format: (_, row) => groupOf(row) },",
    "  { key: 'note', label: 'Note', format: (_, row) => row.note || t('tip.none') },",
    "  { key: 'id', label: 'Done', format: (_, row) => (row.id ? t('tip.yes') : t('tip.no')) },",
    "  { key: 'nothing', label: 'A filter', type: 'lookup' },",
    ']);',
    '</script>',
    '<template>',
    '  <DataTable :list-query="query" :columns="columns">',
    '    <template #last="{ row }">',
    '      <span v-if="row.run">{{ when(row.run.at) }}</span>',
    "      <span v-else>{{ $t('tip.never') }}</span>",
    '    </template>',
    '  </DataTable>',
    '</template>',
  ].join('\n');
  const words = new Map(Object.entries({ 'tip.nobody': 'Unassigned', 'tip.everybody': 'Everybody', 'tip.none': '—', 'tip.yes': 'Yes', 'tip.no': 'No', 'tip.never': 'Never' }));

  it('finds the columns the file would leave out or write empty, and only those', () => {
    const fields = rowFields(new Map([[`${HUB}/apps/tip/frontend/pages/Made.vue`, page]])).get(`${HUB}/apps/tip/frontend/pages/Made.vue`)!;
    expect(holes(page, `${HUB}/apps/tip/frontend/pages/Made.vue`, fields, (key) => words.get(key))).toEqual([
      '10 place: no field of its rows',
      '11 person: empty in the file',
      '12 group: empty in the file',
      '13 table: empty in the file',
      '14 last: empty in the file',
    ]);
  });

  const statuses = [
    '<script setup lang="ts">',
    "import type { DataTableColumn } from '@erplora/ui/components';",
    'interface Bill { id: string; number: string; status: string; overdue: boolean; shown_status: string; guest: string; every: string; day: string }',
    "const shownOf = (bill: Bill): string => (bill.overdue ? 'overdue' : bill.status);",
    "const guestOf = (bill: Bill): string => bill.guest || t('bill.nobody');",
    'const columns = computed<DataTableColumn<Bill>[]>(() => [',
    "  { key: 'status', label: 'Status', format: (_, row) => t(`bill.status.${shownOf(row)}`), filter: { type: 'select', options } },",
    "  { key: 'status', label: 'Status', format: (_, row) => t(`bill.status.${row.overdue ? 'overdue' : row.status}`), filter: { type: 'select', options } },",
    "  { key: 'status', exportKey: 'shown_status', label: 'Status', cell: 'status', filter: { type: 'select', options } },",
    "  { key: 'status', exportKey: 'shown_status', label: 'Status', format: (_, row) => t(`bill.status.${row.shown_status}`), filter: { type: 'select', options } },",
    "  { key: 'status', label: 'Status', format: (value) => t(`bill.status.${String(value)}`), filter: { type: 'select', options } },",
    "  { key: 'guest', label: 'Guest', format: (_, row) => `${guestOf(row)} · ${t(`bill.every.${row.every}`)}`, exportOptions: [{ value: '', label: t('bill.nobody') }] },",
    "  { key: 'number', label: 'Number', format: (_, row) => `${row.number} · ${shownOf(row)}` },",
    "  { key: 'every', label: 'Every', format: (_, row) => `${t(`bill.every.${row.every}`)} · ${t(`bill.day.${row.day}`)}`, filter: { type: 'select', options: EVERY.map((value) => ({ value, label: t(`bill.every.${value}`) })) } },",
    "  { key: 'status', exportKey: 'shown_status', label: 'Status', cell: 'pill', format: (_, row) => t(`bill.status.${shownOf(row)}`), filter: { type: 'select', options } },",
    "  { key: 'status', exportKey: 'shown_status', label: 'Status', cell: 'pill', format: (_, row) => t(`bill.status.${row.shown_status}`), filter: { type: 'select', options } },",
    ']);',
    '</script>',
    '<template>',
    '  <DataTable :table="table" :columns="columns">',
    '    <template #status="{ row }">',
    '      <StatusPill :tone="toneOf(row)" :label="t(`bill.status.${shownOf(row)}`)" />',
    '    </template>',
    '    <template #pill="{ row }">',
    '      <StatusPill :label="t(`bill.status.${row.shown_status}`)" />',
    '    </template>',
    '  </DataTable>',
    '</template>',
  ].join('\n');

  it('finds the closed lists whose table paints a value worked out from other fields than the one the file writes', () => {
    const path = `${HUB}/apps/invoice/frontend/pages/Bills.vue`;
    const fields = rowFields(new Map([[path, statuses]])).get(path)!;
    expect(holes(statuses, path, fields, (key) => words.get(key))).toEqual([
      '7 status: another value in the file, painted from overdue',
      '8 status: another value in the file, painted from overdue',
      '9 status: another value in the file, painted from overdue, status',
      '15 status: another value in the file, painted from overdue, status',
    ]);
  });

  it('follows the columns a table takes from a module of its own frontend, as its own', () => {
    const page = `${HUB}/apps/order/frontend/pages/Orders.vue`;
    const module = `${HUB}/apps/order/frontend/composables/useColumns.ts`;
    const text = [
      '<script setup lang="ts">',
      "import { useColumns } from '../composables/useColumns';",
      'const columns = useColumns();',
      '</script>',
      '<template>',
      '  <DataTable :table="table" :columns="columns">',
      "    <template #customer=\"{ row }\"><span>{{ row.customer || $t('order.gone') }}</span></template>",
      '  </DataTable>',
      '</template>',
    ].join('\n');
    const columns = [
      "import type { DataTableColumn } from '@erplora/ui/components';",
      'interface Order { number: string; customer: string }',
      "export const useColumns = () => computed<DataTableColumn<Order>[]>(() => [",
      "  { key: 'number', label: 'Number' },",
      "  { key: 'customer', label: 'Customer', cell: 'customer' },",
      "  { key: 'customer', label: 'Customer', cell: 'customer', exportOptions: [{ value: '', label: t('order.gone') }] },",
      ']);',
    ].join('\n');
    const fields = rowFields(new Map([[page, text], [module, columns]]));
    const imported = importedColumns(text, page, new Map([[module, columns]]), fields);
    expect(holes(text, page, fields.get(page)!, (key) => ({ 'order.gone': 'Deleted customer' })[key], imported)).toEqual([
      'apps/order/frontend/composables/useColumns.ts:5 customer: empty in the file',
    ]);
  });

  it('every column of every table that downloads is written as the table shows it, or is left out with its reason', async () => {
    const frontends = hubFrontends({ ui: false });
    const listed = await Promise.all(frontends.map(async ({ app, dir }) => ({ app, files: await frontendSources(dir).catch(() => []) })));
    const all = listed.flatMap(({ app, files }) => files.filter((file) => file.endsWith('.vue')).map((file) => ({ app, file })));
    const read = await readTexts(all.map(({ file }) => file));
    const tables = all.map((one, index) => ({ ...one, text: read[index] })).filter(({ file, text }) => downloads(text, file));
    const code = new Set(listed.flatMap(({ files }) => files.filter((file) => file.endsWith('.ts'))));
    const modules = [...new Set(tables.flatMap(({ file, text }) => relativeImports(text, file)))].filter((module) => code.has(module));
    const texts = await readTexts(modules);
    const withColumns = new Map(modules.map((module, index): [string, string] => [module, texts[index]]).filter(([, text]) => text.includes('DataTableColumn')));
    const fields = rowFields(new Map([...tables.map(({ file, text }) => [file, text] as [string, string]), ...withColumns]));
    const catalogues = new Map(
      await Promise.all(
        [...new Set(tables.map(({ app }) => app))].map(async (app) => {
          const dir = frontends.find((one) => one.app === app)!.dir;
          const [text] = await readTexts([`${dir}/locale/en.json`]);
          return [app, flatten(JSON.parse(text))] as const;
        }),
      ),
    );
    const found = tables.flatMap(({ app, file, text }) =>
      holes(text, file, fields.get(file)!, (key) => catalogues.get(app)?.get(key), importedColumns(text, file, withColumns, fields)).map(
        (hole) => `${file.slice(HUB.length + 1)}:${hole}`,
      ),
    );
    const leftOut = (hole: string): string => hole.replace(/:\d+ ([^:]+):.*$/, ' $1');
    expect(tables.length).toBeGreaterThan(50);
    expect(found.filter((hole) => !(leftOut(hole) in LEFT_OUT))).toEqual([]);
    expect(Object.keys(LEFT_OUT).filter((one) => !found.some((hole) => leftOut(hole) === one)), 'no longer left out: take them off LEFT_OUT').toEqual([]);
  }, NO_CLOCK);
});
