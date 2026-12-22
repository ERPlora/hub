// The state of the rows a list shows (active, closed, all…) is part of its address, like its search and its filters: a
// reload, Back or a link must not lose it. The filters of the table are there already (`route-query`); a selector of
// the screen beside them keeps its value with `useAddressChoice`. A list that takes it from a ref of the page fails here.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, hubFrontends, linesWhere } from './__tests__/frontend-sources';

/** What the lists' reads call the state of their rows. */
const STATE_PARAMS = ['status', 'state', 'is_active', 'enabled'];

/** `ref('active')`: a value the page keeps to itself. The table's own filters are an object. */
function isRefOfText(init: ts.Expression): boolean {
  if (!ts.isCallExpression(init) || !['ref', 'shallowRef'].includes(init.expression.getText())) return false;
  const start = init.arguments.at(0);
  return start !== undefined && ts.isStringLiteralLike(bare(start));
}

/** What each constant of the file starts as, by name. */
function constantsOf(file: ts.SourceFile): Map<string, ts.Expression> {
  const found = new Map<string, ts.Expression>();
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) found.set(node.name.text, node.initializer);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** Whether `node` reads a ref of text of the page, by itself or through the constants it names. */
function readsRefOfText(node: ts.Node, constants: Map<string, ts.Expression>, seen: Set<string>): boolean {
  if (ts.isPropertyAccessExpression(node)) return readsRefOfText(node.expression, constants, seen);
  if (!ts.isIdentifier(node)) return ts.forEachChild(node, (child) => readsRefOfText(child, constants, seen)) ?? false;
  const init = constants.get(node.text);
  if (!init || seen.has(node.text)) return false;
  seen.add(node.text);
  return isRefOfText(init) || readsRefOfText(init, constants, seen);
}

/** The lines where a component whose table keeps its state in the address asks for the rows' state out of a ref. */
export function statesOutOfTheAddress(text: string, name: string): number[] {
  if (!/[\s:]route-query\b/.test(text)) return [];
  return linesWhere(text, name, (node) => {
    const asked = ts.isPropertyAssignment(node) ? node.initializer : ts.isShorthandPropertyAssignment(node) ? node.name : null;
    if (!asked || !STATE_PARAMS.includes((node as ts.PropertyAssignment).name.getText())) return false;
    return readsRefOfText(asked, constantsOf(node.getSourceFile()), new Set());
  });
}

const screen = (...script: string[]): string =>
  ['<script setup lang="ts">', ...script, '</script>', '<template>', '  <DataTable route-query />', '</template>'].join('\n');

describe('guardrail: the state of the rows a list shows is in its address', () => {
  it('finds a state read from a ref of the page, by itself or through a constant', () => {
    expect(statesOutOfTheAddress(screen("const shown = ref<State>('active');", 'const query = () => ({ status: shown.value });'), 'a.vue')).toEqual([3]);
    const segment = ["const tab = shallowRef('open' as Tab);", "const status = tab.value === 'all' ? undefined : tab.value;", 'const query = { ...(status ? { status } : {}) };'];
    expect(statesOutOfTheAddress(screen(...segment), 'a.vue')).toEqual([4]);
  });

  it('not one kept in the address, one of the table’s filters, nor one of a table that keeps its state to itself', () => {
    const query = 'const query = () => ({ status: shown.value });';
    expect(statesOutOfTheAddress(screen("const shown = useAddressChoice('status', STATES);", query), 'a.vue')).toEqual([]);
    expect(statesOutOfTheAddress(screen("const filters = ref<DataTableFilters>({ status: 'active' });", 'const query = () => ({ status: filters.value.status });'), 'a.vue')).toEqual([]);
    expect(statesOutOfTheAddress(screen("const shown = ref('active');", query).replace(' route-query', ''), 'a.vue')).toEqual([]);
  });

  it('no list of the Hub leaves it out', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), statesOutOfTheAddress)).toEqual({});
  });
});
