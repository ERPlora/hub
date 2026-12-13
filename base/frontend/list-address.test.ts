// Every list of the Hub keeps what the person sees in the address (`route-query` of the DataTable): a reload, Back or a
// shared link shows it as it was left. A table inside a dialog or a sheet keeps its state to itself, and is listed
// below with that reason. A new list without it fails here.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';

/** The tables that do not keep their state in the address, by file, and why. */
const OWN_STATE: Record<string, string> = {
  'apps/modifier/frontend/components/GroupSheet.vue': 'the options of a group, in its dialog',
  'apps/sales_order/frontend/components/CustomerPicker.vue': 'the first step of a new order, gone once a customer is chosen',
  'apps/service/frontend/components/GrantsSheet.vue': 'the grants of a package, in its sheet',
  'apps/service/frontend/components/MovementsSheet.vue': 'the movements of a package, in its sheet',
  'apps/service/frontend/components/OrphansSheet.vue': 'the sessions left without a package, in their sheet',
  'apps/task/frontend/components/ProjectSheet.vue': 'the tasks of a project, in its sheet',
};

/** The end of the tag that starts at `start`: its first `>` outside quotes (`@x="(a) => b"`). */
function tagEnd(text: string, start: number): number {
  let quote = '';
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) quote = ch === quote ? '' : quote;
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return i;
  }
  return text.length;
}

/** The lines of the template's `<DataTable>` tags without `route-query`. */
export function tablesWithoutAddress(text: string): number[] {
  const from = text.indexOf('<template>');
  if (from < 0) return [];
  const lines: number[] = [];
  for (const match of text.slice(from).matchAll(/<DataTable\b/g)) {
    const start = from + (match.index ?? 0);
    const tag = text.slice(start, tagEnd(text, start) + 1);
    if (!/[\s:]route-query\b/.test(tag)) lines.push(text.slice(0, start).split('\n').length);
  }
  return lines;
}

describe('guardrail: every list of the Hub keeps its state in the address', () => {
  it('finds a table without `route-query`, and not one with it, bound or not', () => {
    const vue = [
      '<script setup lang="ts">',
      "const rows = ref<DataTableRow[]>([]);",
      '</script>',
      '<template>',
      '  <DataTable',
      '    :rows="rows"',
      '    @action="(event) => run(event)"',
      '  />',
      '  <DataTable route-query="slots" :rows="rows" />',
      '  <DataTable',
      '    :route-query="routeQuery"',
      '  />',
      '</template>',
    ].join('\n');
    expect(tablesWithoutAddress(vue)).toEqual([5]);
  });

  it('every DataTable has `route-query` but those inside a dialog or a sheet', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), tablesWithoutAddress);
    const files = [...new Set(Object.values(found).flat().map((where) => where.replace(/:\d+$/, '')))].sort();
    expect(files).toEqual(Object.keys(OWN_STATE).sort());
  });
});
