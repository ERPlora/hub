// The file of a list says in each cell what its table shows. The server writes it from the fields of the list's rows,
// never from what a cell paints, so a column that is no field of them is left out of the file (Time clock › Records
// downloaded with no «Location»), and one whose value is missing comes empty where the screen says «Unassigned» (a tip
// to nobody). So in every table that downloads, each column is a field of its rows (its `key`, or the one `exportKey`
// names), and one that says something in the place of a missing value gives the file the same words: `exportOptions`
// with the text of `value: ''`, or a field the server already writes in words.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { flatten } from './__tests__/app-catalogues';
import { type Scope, said, saidByFormat, scopeOf, standsInForNothing } from './__tests__/cell-words';
import { frontendSources, HUB, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { rowFields } from './__tests__/row-types';
import { elements, gives, INTERPOLATION, templateRoot, type TemplateNode } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';
import { readTexts } from '../../vitest.offload';

/** The columns the file leaves out on purpose, by component and key, each with why. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  'apps/staff/frontend/pages/MembersPage.vue hourly_rate':
    'What each person is paid is no field of the team’s list: it is read apart, with its own permission.',
  'apps/staff/frontend/pages/TimeOffPage.vue reason':
    'Only in «My requests», which reads the person’s own requests and offers no download.',
};

interface Column {
  key: string;
  line: number;
  props: Map<string, ts.Expression>;
}

const textOf = (node: ts.Expression | undefined): string | undefined => (node && ts.isStringLiteralLike(node) ? node.text : undefined);

function propsOf(node: ts.ObjectLiteralExpression): Map<string, ts.Expression> {
  return new Map(
    node.properties.flatMap((prop): [string, ts.Expression][] =>
      ts.isPropertyAssignment(prop) && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) ? [[prop.name.text, prop.initializer]] : [],
    ),
  );
}

/** The columns a component writes: the objects with a `key` and a `label` that are no filter (`type`) nor action. */
function columnsOf({ file }: Scope): Column[] {
  const found: Column[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = propsOf(node);
      const key = textOf(props.get('key'));
      if (key && props.has('label') && !props.has('type') && !props.has('icon') && textOf(props.get('cellType')) !== 'actions') {
        found.push({ key, line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, props });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const filterOf = (column: Column): Map<string, ts.Expression> => {
  const filter = column.props.get('filter');
  return filter && ts.isObjectLiteralExpression(filter) ? propsOf(filter) : new Map();
};

/** Whether the file already has the words of `column`: those of an empty value, a field of the server's own for it, or a
 *  closed list of codes, which is never empty. */
function sayTheFile(column: Column): boolean {
  const own = textOf(column.props.get('exportKey'));
  if (own && !own.includes('.')) return true;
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

/** The columns of `text` (the component `path`) the file would leave out or write empty, as `<line> <key>: <why>`.
 *  `fields` are those of its rows. */
function holes(text: string, path: string, fields: ReadonlySet<string>, words: Scope['text']): string[] {
  const [{ code, offset }] = scriptBlocks(text, path);
  const scope = scopeOf(path, code, words);
  const root = templateRoot(text, path);
  return columnsOf(scope).flatMap((column) => {
    const at = `${column.line + offset} ${column.key}`;
    const written = (textOf(column.props.get('exportKey')) ?? column.key).split('.')[0];
    if (!fields.has(written)) return [`${at}: no field of its rows`];
    if (sayTheFile(column)) return [];
    const cell = textOf(column.props.get('cell'));
    const format = column.props.get('format');
    const standsIn = cell ? slotStandsIn(root, cell, scope) : !!format && standsInForNothing(saidByFormat(format, scope));
    return standsIn ? [`${at}: empty in the file`] : [];
  });
}

/** Whether a DataTable of `text` (the component `path`) is linked to its table, so it downloads. */
function downloads(text: string, path: string): boolean {
  const root = text.includes('<DataTable') ? templateRoot(text, path) : undefined;
  return [...(root ? elements(root) : [])].some((node) => node.tag === 'DataTable' && (node.props ?? []).some((prop) => gives(prop, 'table')));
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

  it('every column of every table that downloads is written as the table shows it, or is left out with its reason', async () => {
    const frontends = hubFrontends({ ui: false });
    const listed = await Promise.all(frontends.map(async ({ app, dir }) => ({ app, files: await frontendSources(dir).catch(() => []) })));
    const all = listed.flatMap(({ app, files }) => files.filter((file) => file.endsWith('.vue')).map((file) => ({ app, file })));
    const read = await readTexts(all.map(({ file }) => file));
    const tables = all.map((one, index) => ({ ...one, text: read[index] })).filter(({ file, text }) => downloads(text, file));
    const fields = rowFields(new Map(tables.map(({ file, text }) => [file, text])));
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
      holes(text, file, fields.get(file)!, (key) => catalogues.get(app)?.get(key)).map((hole) => `${file.slice(HUB.length + 1)}:${hole}`),
    );
    const leftOut = (hole: string): string => hole.replace(/:\d+ ([^:]+):.*$/, ' $1');
    expect(tables.length).toBeGreaterThan(50);
    expect(found.filter((hole) => !(leftOut(hole) in LEFT_OUT))).toEqual([]);
    expect(Object.keys(LEFT_OUT).filter((one) => !found.some((hole) => leftOut(hole) === one)), 'no longer left out: take them off LEFT_OUT').toEqual([]);
  }, NO_CLOCK);
});
