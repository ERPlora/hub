// Every list of the Hub downloads in Excel, PDF or CSV: each DataTable is linked to the server table it shows (`table`),
// whose list query gives its bar «Download» and, with Reports on, «Analyze». A table that is no list of the business's
// records offers neither and is listed in UNDOWNLOADED_TABLES, by file, with why.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { elements, gives, templateRoot } from './__tests__/template-ast';
import { UNDOWNLOADED_TABLES } from './__tests__/undownloaded-tables';
import { NO_CLOCK } from '../../vitest.load';

const TABLE = /<(?:DataTable|data-table)(?=[\s/>])/;

/** The lines of the DataTables of `text` (the component `name`) not linked to their table, or still handed a
 *  `list-query` the DataTable no longer takes. */
export function tablesWithoutListQuery(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || !TABLE.test(text)) return [];
  const root = templateRoot(text, name);
  if (!root) return [];
  return [...elements(root)]
    .filter((node) => node.tag === 'DataTable' || node.tag === 'data-table')
    .filter((node) => {
      const props = node.props ?? [];
      const linked = props.some((prop) => gives(prop, 'table'));
      return !linked || props.some((prop) => gives(prop, 'list-query') || gives(prop, 'listQuery'));
    })
    .map((node) => node.loc.start.line);
}

const fileOf = (where: string): string => where.slice(0, where.lastIndexOf(':'));

describe('guardrail: every DataTable is linked to its table, or is no list of records', () => {
  it('finds the tables not linked to their table, and only those', () => {
    const page = [
      '<script setup lang="ts">',
      "const tag = '<DataTable :columns=\"columns\" />';",
      '</script>',
      '<template>',
      '  <DataTable :columns="columns" :rows="rows" />',
      '  <DataTable',
      '    testid="sales"',
      '    :table="table"',
      '  />',
      '  <DataTable v-bind:table="list" />',
      '  <data-table :table="list" :title="a > b ? \'x\' : \'y\'" />',
      '  <DataTable v-bind="{ table: list, testid: \'x\' }" />',
      '  <DataTable :title="a > b ? \'x\' : \'y\'" :table-of="list" />',
      "  <DataTable :list-query=\"{ operation: 'sale.sale.list', params }\" />",
      '  <DataTable :table="table" :list-query="query" />',
      '  <DataTableToolbar />',
      '</template>',
    ].join('\n');
    expect(tablesWithoutListQuery(page, 'Page.vue')).toEqual([5, 13, 14, 15]);
    expect(tablesWithoutListQuery('const tag = "<DataTable />";', 'notes.ts')).toEqual([]);
  });

  it('every DataTable of the Hub is linked to its table, or is a table without «Download», with its reason', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), tablesWithoutListQuery)).flat();
    const unexplained = found.filter((where) => !(fileOf(where) in UNDOWNLOADED_TABLES));
    expect(unexplained, 'link the table to the server table it shows (`:table="table"`)').toEqual([]);
    const stale = Object.keys(UNDOWNLOADED_TABLES).filter((file) => !found.some((where) => fileOf(where) === file));
    expect(stale, 'these tables download now: take them out of UNDOWNLOADED_TABLES').toEqual([]);
  }, NO_CLOCK);

  it('says why each table without «Download» has none, in a sentence', () => {
    const unsaid = Object.entries(UNDOWNLOADED_TABLES).filter(([, why]) => why.length < 30 || !why.endsWith('.'));
    expect(unsaid.map(([file]) => file)).toEqual([]);
  });
});
