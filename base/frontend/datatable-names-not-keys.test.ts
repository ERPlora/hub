// A table names a thing by the name a person reads, never by the key or the id the server keeps for it: Taxes › Aliases
// painted a category as «restaurant.food» while its rows already brought «Restauración — comida». So a column of a key
// or an id (`<thing>_key`, `<thing>_id`) whose rows also bring the name of that thing (`<thing>`, `<thing>_name`,
// `<thing>_display_name` or `<thing>_label`) paints that name, with its `format` or a cell slot, and, where its table
// downloads, the file writes the name too: an `exportKey` that names no key nor id, or the words of a closed list.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { frontendSources, HUB, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { rowFields } from './__tests__/row-types';
import { type Column, columnsOf, downloads, filterOf, textOf } from './__tests__/table-columns';
import { NO_CLOCK } from '../../vitest.load';
import { readTexts } from '../../vitest.offload';

const KEYED = /^(.+)_(?:key|id)$/;
const NAMES = ['', '_name', '_display_name', '_label'];

/** Whether the file of a list writes `column` in words: a field that is no key nor id, or the labels of its codes. */
function writesWords(column: Column): boolean {
  const own = textOf(column.props.get('exportKey'));
  if (own) return !KEYED.test(own.split('.')[0]);
  if (column.props.has('exportOptions')) return true;
  const filter = filterOf(column);
  return textOf(filter.get('type')) === 'select' && !filter.has('key');
}

/** The columns of `text` (the component `path`) that show a key or an id where their rows bring its name, as
 *  `<line> <key>: <why>`. `fields` are those of its rows. */
function keysForNames(text: string, path: string, fields: ReadonlySet<string>): string[] {
  const download = downloads(text, path);
  return scriptBlocks(text, path).flatMap(({ code, offset }) =>
    columnsOf(ts.createSourceFile(path.replace(/\.vue$/, '.ts'), code, ts.ScriptTarget.Latest, true)).flatMap((column) => {
      const thing = KEYED.exec(column.key)?.[1];
      const name = thing && NAMES.map((one) => `${thing}${one}`).find((field) => fields.has(field));
      if (!name) return [];
      const at = `${column.line + offset} ${column.key}`;
      if (!column.props.has('format') && !column.props.has('cell')) return [`${at}: paints the key where its rows bring ${name}`];
      return download && !writesWords(column) ? [`${at}: downloads the key where its rows bring ${name}`] : [];
    }),
  );
}

describe('guardrail: a table names a thing by its name, never by its key', () => {
  const page = [
    '<script setup lang="ts">',
    "import type { DataTableColumn } from '@erplora/ui/components';",
    'interface Alias { id: string; alias: string; category_key: string; category_name: string; group_id: string; group_label: string;',
    '  zone_id: string; zone_display_name: string; place_id: string; place_name: string; kind_key: string; kind_name: string; owner_id: string;',
    '  table_id: string; table: string }',
    'const columns = computed<DataTableColumn<Alias>[]>(() => [',
    "  { key: 'category_key', label: 'Category' },",
    "  { key: 'group_id', label: 'Group', format: (_, row) => row.group_label },",
    "  { key: 'zone_id', label: 'Zone', cell: 'zone', exportKey: 'zone_id' },",
    "  { key: 'place_id', label: 'Place', format: (_, row) => row.place_name, exportKey: 'place_name' },",
    "  { key: 'kind_key', label: 'Kind', format: (_, row) => row.kind_name, filter: { type: 'select', options } },",
    "  { key: 'owner_id', label: 'Owner' },",
    "  { key: 'table_id', label: 'Table' },",
    "  { key: 'alias', label: 'Alias' },",
    "  { key: 'category_key', label: 'A filter', type: 'lookup' },",
    ']);',
    '</script>',
    '<template>',
    '  <DataTable :table="table" :columns="columns" />',
    '</template>',
  ].join('\n');

  it('finds the columns that paint or download a key where their rows bring its name, and only those', () => {
    const path = `${HUB}/apps/tax/frontend/pages/Made.vue`;
    const fields = rowFields(new Map([[path, page]])).get(path)!;
    expect(keysForNames(page, path, fields)).toEqual([
      '7 category_key: paints the key where its rows bring category_name',
      '8 group_id: downloads the key where its rows bring group_label',
      '9 zone_id: downloads the key where its rows bring zone_display_name',
      '13 table_id: paints the key where its rows bring table',
    ]);
  });

  it('no table of the Hub shows a key where its rows bring the name', async () => {
    const frontends = hubFrontends({ ui: false });
    const listed = await Promise.all(frontends.map(async ({ dir }) => frontendSources(dir).catch(() => [])));
    const files = listed.flat().filter((file) => !file.endsWith('.test.ts'));
    const read = await readTexts(files);
    const tables = files.map((file, index) => ({ file, text: read[index] })).filter(({ text }) => text.includes('DataTableColumn<'));
    const fields = rowFields(new Map(tables.map(({ file, text }) => [file, text])));
    const found = tables.flatMap(({ file, text }) => keysForNames(text, file, fields.get(file)!).map((one) => `${file.slice(HUB.length + 1)}:${one}`));
    expect(tables.length).toBeGreaterThan(50);
    expect(found).toEqual([]);
  }, NO_CLOCK);
});
