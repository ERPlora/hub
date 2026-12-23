// What a list's screen chooses over its rows (their state, the period, the day, the month, whose) is part of its
// address, like its search and its filters: a reload, Back or a link must not lose it. The table keeps its own there
// (`route-query`); a choice of the screen beside it keeps its value with `useAddressChoice` or `useAddressValue`. A
// screen whose list reads a choice out of a ref of the page fails here, also when a composable asks for that list, and
// so does a report without a table whose segment (the period of the revenue) is read out of one.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { parse } from 'vue/compiler-sfc';

import { bare, findingsByApp, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';

/** What the rows of a list come from. */
const READS = ['useServerTable', 'useLive', 'useLiveList', 'useLiveAllRows'];
/** What a ref bound to these is not a choice of the screen: what the person types, or the table's own state. */
const NOT_CHOICES = ['ion-input', 'ion-textarea', 'ion-searchbar', 'DataTable'];
/** What asks for the rows of a table a page at a time: a composable with one of these is the state of a list. */
const LIST_READS = /\b(useServerTable|useLiveList)\(/;
/** In a composable no template says which ref the person types in: the search goes by its name. */
const TYPED_IN_COMPOSABLES = ['search'];
const ELEMENT = 1;
const DIRECTIVE = 7;

/** What a choice starts as when it is not written out: a call, a constant, another value, the first of a list. */
const NAMED_STARTS = [ts.isCallExpression, ts.isIdentifier, ts.isPropertyAccessExpression, ts.isElementAccessExpression];

/** `ref('today')`, `ref(null)`, `ref(todayIn(zone))`, `ref(PERIODS[0])`: a value the page keeps to itself. The table's
 *  filters are an object, and a toggle is a yes or no. */
function isChoiceRef(init: ts.Expression): boolean {
  if (!ts.isCallExpression(init) || !['ref', 'shallowRef'].includes(init.expression.getText())) return false;
  const start = init.arguments.at(0);
  if (start === undefined) return false;
  const value = bare(start);
  return ts.isStringLiteralLike(value) || value.kind === ts.SyntaxKind.NullKeyword || NAMED_STARTS.some((is) => is(value));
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

/** The names the template binds to the components named `tags`. */
function boundTo(tags: readonly string[], text: string): Set<string> {
  const names = new Set<string>();
  const visit = (node: { type: number; tag?: string; props?: { type: number; exp?: { content: string } }[]; children?: unknown[] }): void => {
    if (node.type === ELEMENT && tags.includes(node.tag ?? '')) {
      for (const prop of node.props ?? []) {
        const root = prop.type === DIRECTIVE ? /^[A-Za-z_$][\w$]*/.exec(prop.exp?.content.trim() ?? '') : null;
        if (root) names.add(root[0]);
      }
    }
    for (const child of (node.children ?? []) as (typeof node)[]) visit(child);
  };
  const ast = parse(text).descriptor.template?.ast;
  if (ast) visit(ast as Parameters<typeof visit>[0]);
  return names;
}

/** The choice refs `node` reads, by itself or through the constants it names: the lines they are declared on. */
function choicesRead(node: ts.Node, constants: Map<string, ts.Expression>, seen: Set<string>, found: Map<string, ts.Node>): void {
  if (ts.isPropertyAccessExpression(node)) return choicesRead(node.expression, constants, seen, found);
  if (!ts.isIdentifier(node)) return void ts.forEachChild(node, (child) => choicesRead(child, constants, seen, found));
  const init = constants.get(node.text);
  if (!init || seen.has(node.text)) return;
  seen.add(node.text);
  if (isChoiceRef(init)) found.set(node.text, init);
  else choicesRead(init, constants, seen, found);
}

/** A component whose table keeps its state in the address, or a composable that asks for a list. */
const holdsAList = (text: string, name: string): boolean => (name.endsWith('.vue') ? /[\s:]route-query\b/ : LIST_READS).test(text);

/** What a file's reads and which of the refs they read are choices: where a list is held, its list's, but not what is
 *  typed; in a page without one, what its segment picks and hands by itself to a composable (a report's own read): one
 *  that only opens a part of the screen reaches none. `null`, nothing to look at. */
function lookedAt(text: string, name: string): { reads: (call: string) => boolean; choice: (ref: string) => boolean; byItself: boolean } | null {
  if (holdsAList(text, name)) {
    const exempt = name.endsWith('.vue') ? boundTo(NOT_CHOICES, text) : new Set(TYPED_IN_COMPOSABLES);
    return { reads: (call) => READS.includes(call), choice: (ref) => !exempt.has(ref), byItself: false };
  }
  const picked = /(^|\/)pages\/[^/]+\.vue$/.test(name) ? boundTo(['ion-segment'], text) : new Set<string>();
  return picked.size > 0 ? { reads: (call) => /^use[A-Z]/.test(call), choice: (ref) => picked.has(ref), byItself: true } : null;
}

/** The lines where a component or a composable that holds a list, or a report with a segment, declares a choice its
 *  reads take out of a ref. */
export function choicesOutOfTheAddress(text: string, name: string): number[] {
  const looked = lookedAt(text, name);
  if (!looked) return [];
  return scriptBlocks(text, name).flatMap(({ code, offset }) => {
    const file = ts.createSourceFile(name.endsWith('.vue') ? `${name}.ts` : name, code, ts.ScriptTarget.Latest, true);
    const all = constantsOf(file);
    const constants = looked.byItself ? new Map([...all].filter(([, init]) => isChoiceRef(init))) : all;
    const found = new Map<string, ts.Node>();
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && looked.reads(node.expression.getText())) {
        for (const argument of node.arguments) choicesRead(argument, constants, new Set(), found);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    return [...found]
      .filter(([ref]) => looked.choice(ref))
      .map(([, init]) => file.getLineAndCharacterOfPosition(init.getStart(file)).line + 1 + offset)
      .sort((a, b) => a - b);
  });
}

const screen = (script: string[], template = '<DataTable route-query />'): string =>
  ['<script setup lang="ts">', ...script, '</script>', '<template>', `  ${template}`, '</template>'].join('\n');

describe('guardrail: what a list’s screen chooses over its rows is in its address', () => {
  it('finds a state read from a ref of the page, by itself or through a constant', () => {
    expect(choicesOutOfTheAddress(screen(["const shown = ref<State>('active');", 'useServerTable({ filters: () => ({ status: shown.value }) });']), 'a.vue')).toEqual([2]);
    const segment = ["const tab = shallowRef('open' as Tab);", "const status = tab.value === 'all' ? undefined : tab.value;", 'useLiveList(OP, () => ({ ...(status ? { status } : {}) }));'];
    expect(choicesOutOfTheAddress(screen(segment), 'a.vue')).toEqual([2]);
  });

  it('finds a period, a month that starts as none and a day of the clock, also when the read spreads them', () => {
    const period = ["const period = shallowRef<Period>('today');", 'const bounds = computed(() => periodBounds(period.value, today.value));', 'useServerTable({ filters: () => ({ ...bounds.value }) });'];
    expect(choicesOutOfTheAddress(screen(period), 'a.vue')).toEqual([2]);
    const days = ['const chosen = ref<string | null>(null);', 'const day = ref(todayIn(zone));', 'useLiveList(OP, () => ({ month: chosen.value, date: day.value }), () => windows);'];
    expect(choicesOutOfTheAddress(screen(days), 'a.vue')).toEqual([2, 3]);
    const report = ["const choice = ref<Choice>('today');", 'const params = computed(() => ({ period: choice.value }));', "useLive('staff.commission.report', params);"];
    expect(choicesOutOfTheAddress(screen(report), 'a.vue')).toEqual([2]);
  });

  it('finds one that starts from a constant, from another value or from the first of its list', () => {
    const constant = ["const START = 'all';", 'const whose = ref(START);', 'useLiveList(OP, () => ({ whose: whose.value }));'];
    expect(choicesOutOfTheAddress(screen(constant), 'a.vue')).toEqual([3]);
    const another = ['const day = ref(today.value);', "useLive('reservation.availability.day', () => ({ date: day.value }));"];
    expect(choicesOutOfTheAddress(screen(another), 'a.vue')).toEqual([2]);
    const first = ['const period = shallowRef<Period>(PERIODS[0]);', 'useServerTable({ filters: () => ({ period: period.value }) });'];
    expect(choicesOutOfTheAddress(screen(first), 'a.vue')).toEqual([2]);
  });

  it('finds one in the composable that asks for the list, but not the search typed there nor a composable without a list', () => {
    const order = ["const order = ref<Order>('newest');", "const search = ref('');", 'const query = computed(() => ({ order: order.value, search: search.value }));'];
    expect(choicesOutOfTheAddress([...order, 'useLiveList(OP, () => query.value, () => windows);'].join('\n'), 'useInbox.ts')).toEqual([1]);
    expect(choicesOutOfTheAddress([...order, 'useLive(OP, () => query.value);'].join('\n'), 'useInbox.ts')).toEqual([]);
  });

  it('not one kept in the address, the table’s filters, a toggle, nor a ref the list does not read', () => {
    const read = 'useServerTable({ filters: () => ({ status: shown.value }) });';
    expect(choicesOutOfTheAddress(screen(["const shown = useAddressChoice('status', STATES);", read]), 'a.vue')).toEqual([]);
    expect(choicesOutOfTheAddress(screen(["const shown = useAddressValue('month', MONTH);", read]), 'a.vue')).toEqual([]);
    expect(choicesOutOfTheAddress(screen(["const filters = ref<DataTableFilters>({ status: 'active' });", 'useServerTable({ filters: () => filters.value });']), 'a.vue')).toEqual([]);
    expect(choicesOutOfTheAddress(screen(['const pending = ref(false);', 'useLiveList(OP, () => ({ pending: pending.value }));']), 'a.vue')).toEqual([]);
    expect(choicesOutOfTheAddress(screen(["const editing = ref('');", "useServerTable({ filters: () => ({ status: 'all' }) });"]), 'a.vue')).toEqual([]);
  });

  it('not what the person types in a field, the table’s own state, nor a table that keeps its state to itself', () => {
    const typed = ["const nif = shallowRef('');", "useLive('verifactu.chain.status', () => ({ issuer_nif: nif.value }));"];
    expect(choicesOutOfTheAddress(screen(typed, '<ion-input :value="nif" /><DataTable route-query />'), 'a.vue')).toEqual([]);
    const sort = ["const sort = ref('created_at');", 'useLiveList(OP, () => ({ sort: sort.value }));'];
    expect(choicesOutOfTheAddress(screen(sort, '<DataTable :sort="sort" route-query />'), 'a.vue')).toEqual([]);
    expect(choicesOutOfTheAddress(screen(["const shown = ref('active');", 'useServerTable({ filters: () => ({ status: shown.value }) });'], '<DataTable />'), 'a.vue')).toEqual([]);
  });

  it('finds the segment of a report without a table, and not one that only changes what is on screen', () => {
    const report = ["const period = shallowRef<Period>('this_month');", 'const summary = useRevenue(() => period.value);'];
    const segment = '<ion-segment scrollable :value="period" @ion-change="period = $event.detail.value" />';
    expect(choicesOutOfTheAddress(screen(report, segment), 'pages/a.vue')).toEqual([2]);
    expect(choicesOutOfTheAddress(screen(["const period = useAddressChoice('period', PERIODS);", report[1]], segment), 'pages/a.vue')).toEqual([]);
    expect(choicesOutOfTheAddress(screen(report, '<ion-input :value="period" />'), 'pages/a.vue')).toEqual([]);
    const view = ["const period = shallowRef('edit');", "const editing = computed(() => period.value === 'edit');", 'useDrawing(editing);'];
    expect(choicesOutOfTheAddress(screen(view, segment), 'pages/a.vue')).toEqual([]);
  });

  it('no list of the Hub leaves it out', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), choicesOutOfTheAddress)).toEqual({});
  });
});
