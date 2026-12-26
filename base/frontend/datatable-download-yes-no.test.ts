// The file of a list says a yes or a no as its table does. The download writes one in the words its column names for it
// (`exportOptions`), else in those of its `select` filter, else as Yes or No; a filter's words fit when they say what a
// row holds («Paid», «Pending») and not the rows the filter keeps: Customers › Groups and Tags said «Yes» on screen and,
// from their filter, «Active ones» in the file. So in every table that downloads, a column of a field that holds a yes
// or a no and whose cell says it in words gives the file the same words, in English and in Spanish. A switch or a mark
// says no words, and is left to Yes or No.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { DataTableColumn, DataTableFilterOption } from '@erplora/ui/components';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { exportColumns } from '../../packages/ui/src/components/DataTable/listTools';
import { flatten } from './__tests__/app-catalogues';
import { functionNamed, type Scope, scopeOf } from './__tests__/cell-words';
import { bare, frontendSources, HUB, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { yesNoFields } from './__tests__/row-types';
import { type Column, columnsOf, downloads, filterOf, propsOf, textOf } from './__tests__/table-columns';
import { boundWords, painted, slotsNamed } from './__tests__/table-slots';
import { elements, templateRoot, type TemplateNode } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';
import { readTexts } from '../../vitest.offload';

/** What was judged by hand of a column: the hole this guard finds in it, and why its file says what its table does. */
interface ByHand {
  hole: RegExp;
  why: string;
}

/** Words built at run time. */
const UNREAD = /the words of its options cannot be read$/;

/** The yes or no columns this guard cannot judge, by component and key: words built at run time, or a cell that says
 *  more than the yes or no the file writes. Any other hole of theirs still counts. */
const BY_HAND: Readonly<Record<string, ByHand>> = {
  'apps/expense/frontend/components/ExpenseList.vue paid': {
    hole: UNREAD,
    why: 'its filter’s options and its cell’s pill both take their words from paymentLabel (lib/payment.ts).',
  },
  'apps/pricing/frontend/components/PriceListsTable.vue tax_included': {
    hole: UNREAD,
    why: 'its exportOptions and its cell both take their words from taxBasisLabel (lib/rules.ts).',
  },
  'apps/modifier/frontend/pages/GroupsPage.vue min_choices': {
    // The one word of the file the table does not say alone is the one its cell starts with.
    hole: /the file says «([^»]+)», the table «\1 \(/,
    why: 'its cell says the whole rule of choosing («Required (min. 1) · max. 1»), from three fields; the file writes whether it must be chosen (is_required), in the words that rule starts with.',
  },
};

/** The column a hole is of, as `BY_HAND` names it. */
const columnOf = (hole: string): string => hole.replace(/:\d+ ([^:]+):.*$/, ' $1');

/** Whether a hole is the one judged by hand for its column. */
const excused = (hole: string): boolean => BY_HAND[columnOf(hole)]?.hole.test(hole) ?? false;

/** A language: the component's catalogue, and the Yes and No the file writes on its own. */
interface Language {
  name: string;
  words: Scope['text'];
  yesNo: readonly [string, string];
}

/** The Yes and No of a list's file in Spanish, as the server's catalogue gives them. */
function spanishYesNo(): [string, string] {
  const catalogue = readFileSync(join(HUB, 'packages', 'live', 'live', 'locale', 'es', 'LC_MESSAGES', 'django.po'), 'utf8');
  const said = (word: string) => new RegExp(`msgctxt "list file"\\nmsgid "${word}"\\nmsgstr "([^"]*)"`).exec(catalogue)?.[1];
  return [said('Yes') ?? '', said('No') ?? ''];
}

const isTranslation = (call: ts.CallExpression): boolean => {
  const callee = bare(call.expression);
  return (ts.isIdentifier(callee) && ['t', '$t'].includes(callee.text)) || (ts.isPropertyAccessExpression(callee) && callee.name.text === 't');
};

/** The keys of the catalogue a translation asks for: one written in place, or each side of a choice between two. */
function keysOf(call: ts.CallExpression): string[] {
  const key = call.arguments[0] && bare(call.arguments[0]);
  if (key && ts.isStringLiteralLike(key)) return [key.text];
  if (key && ts.isConditionalExpression(key)) {
    return [key.whenTrue, key.whenFalse].map(bare).flatMap((side) => (ts.isStringLiteralLike(side) ? [side.text] : []));
  }
  return [];
}

/** The words of a text written in place or of one key of the catalogue (`t('x.yes')`); none when they cannot be read. */
function wordsOf(node: ts.Expression | undefined, words: Scope['text']): string | undefined {
  const value = node && bare(node);
  if (value && ts.isStringLiteralLike(value)) return value.text;
  const keys = value && ts.isCallExpression(value) && isTranslation(value) ? keysOf(value) : [];
  return keys.length === 1 ? words(keys[0]) : undefined;
}

/** What a constant of the component holds (`const SHOWN = [...]`, also inside `computed(() => …)`). */
function constantOf(name: string, file: ts.SourceFile): ts.Expression | undefined {
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    const held = statement.declarationList.declarations.find((one) => ts.isIdentifier(one.name) && one.name.text === name)?.initializer;
    if (!held) continue;
    const value = bare(held);
    const [made] = ts.isCallExpression(value) ? value.arguments : [];
    return made && ts.isArrowFunction(made) && !ts.isBlock(made.body) ? made.body : value;
  }
  return undefined;
}

/** The options of a closed list written in place or in a constant (`uses.value` of a `computed` too), each with its
 *  words; none when they cannot be read. */
function optionsIn(node: ts.Expression | undefined, file: ts.SourceFile, words: Scope['text']): DataTableFilterOption[] | undefined {
  const value = node && bare(node);
  const held = value && ts.isPropertyAccessExpression(value) && value.name.text === 'value' ? bare(value.expression) : value;
  if (held && ts.isIdentifier(held)) return optionsIn(constantOf(held.text, file), file, words);
  if (!held || !ts.isArrayLiteralExpression(held)) return undefined;
  const options = held.elements.map((element) => {
    const props = ts.isObjectLiteralExpression(element) ? propsOf(element) : new Map<string, ts.Expression>();
    const [code, label] = [textOf(props.get('value')), wordsOf(props.get('label'), words)];
    return code === undefined || label === undefined ? undefined : { value: code, label };
  });
  return options.every((option) => option !== undefined) ? options : undefined;
}

/** The words the file writes for a yes and for a no of `column`, as the download makes them; none when its options
 *  cannot be read. */
function fileWords(column: Column, file: ts.SourceFile, language: Language): string[] | undefined {
  const filter = filterOf(column);
  const select = textOf(filter.get('type')) === 'select' && filter.has('options');
  const own = column.props.has('exportOptions') ? optionsIn(column.props.get('exportOptions'), file, language.words) : [];
  const choices = select ? optionsIn(filter.get('options'), file, language.words) : [];
  if (!own || !choices) return undefined;
  const asked = {
    key: column.key,
    label: '',
    ...(own.length ? { exportOptions: own } : {}),
    ...(select ? { filter: { type: 'select', options: choices } } : {}),
  } as DataTableColumn<never>;
  const said = exportColumns([asked])[0].options ?? {};
  return [said.true ?? language.yesNo[0], said.false ?? language.yesNo[1]];
}

/** The words of the catalogue `node` may paint, through the functions it calls, of the component or of its app. */
function paintedWords(node: ts.Node, scope: Scope, depth = 3): string[] {
  const found: string[] = [];
  const follow = (name: ts.Expression): void => {
    const called = ts.isIdentifier(name) && depth > 0 ? functionNamed(name.text, scope) : undefined;
    if (called?.[0].body) found.push(...paintedWords(called[0].body, called[1], depth - 1));
  };
  const visit = (current: ts.Node): void => {
    if (ts.isCallExpression(current) && isTranslation(current)) {
      found.push(...keysOf(current).flatMap((key) => scope.text(key) ?? []));
      return;
    }
    if (ts.isCallExpression(current)) follow(bare(current.expression));
    ts.forEachChild(current, visit);
  };
  // A function named in place of one written there (`format: dayOf`).
  if (ts.isIdentifier(node)) follow(node);
  else visit(node);
  return found;
}

/** A cell that is a switch: what it says is no words. */
const SWITCHES = new Set(['ion-toggle', 'ion-checkbox']);

/** The words the table paints in the cell of `column`: its slot's and its `format`'s; none for a switch. */
function screenWords(column: Column, root: TemplateNode | undefined, scope: Scope): string[] {
  const slots = slotsNamed(root, textOf(column.props.get('cell')) ?? '');
  if (column.props.has('toggle') || slots.some((slot) => [...elements(slot)].some((node) => SWITCHES.has(node.tag ?? '')))) return [];
  const inSlots = slots.flatMap((slot) => [...painted(slot), ...[...elements(slot)].flatMap(boundWords)]);
  const format = column.props.get('format');
  return [...new Set([...inSlots, ...(format ? [format] : [])].flatMap((expression) => paintedWords(expression, scope)))];
}

/** The columns of a yes or no of `text` (the component `path`) whose file says other words than its table, as
 *  `<line> <key>: <why>`. `fields` are those of its rows that hold a yes or a no. */
function otherWords(text: string, path: string, fields: ReadonlySet<string>, languages: readonly Language[]): string[] {
  const [{ code, offset }] = scriptBlocks(text, path);
  const root = templateRoot(text, path);
  return languages.flatMap((language) => {
    const scope = scopeOf(path, code, language.words);
    return columnsOf(scope.file).flatMap((column) => {
      const at = `${column.line + offset} ${column.key}`;
      if (!fields.has((textOf(column.props.get('exportKey')) ?? column.key).split('.')[0])) return [];
      const written = fileWords(column, scope.file, language);
      if (!written) return [`${at}: [${language.name}] the words of its options cannot be read`];
      const shown = screenWords(column, root, scope);
      const unseen = written.filter((word) => word !== '' && !shown.includes(word));
      return shown.length && unseen.length ? [`${at}: [${language.name}] the file says «${unseen.join('», «')}», the table «${shown.join('», «')}»`] : [];
    });
  });
}

describe('guardrail: the file of a list says a yes or a no as its table does', () => {
  const page = [
    '<script setup lang="ts">',
    "import type { DataTableColumn } from '@erplora/ui/components';",
    'interface Row { id: string; name: string; is_active: boolean; closed: boolean | null; paid?: boolean; on: boolean; is_default: boolean; kind: boolean }',
    "const SHOWN = computed(() => [{ value: 'true', label: t('x.showActive') }, { value: 'false', label: t('x.showInactive') }]);",
    "const dayOf = (closed: boolean): string => t(closed ? 'x.closed' : 'x.open');",
    'const columns = computed<DataTableColumn<Row>[]>(() => [',
    "  { key: 'name', label: 'Name', format: (_, row) => (row.closed ? t('x.closed') : row.name) },",
    "  { key: 'is_active', label: 'Active', cell: 'active', filter: { type: 'select', options: [{ value: 'true', label: t('x.showActive') }, { value: 'false', label: t('x.showInactive') }] } },",
    "  { key: 'is_active', label: 'Active', cell: 'active', filter: { type: 'select', options: SHOWN.value } },",
    "  { key: 'is_active', label: 'Active', cell: 'active', filter: { type: 'boolean' } },",
    "  { key: 'closed', label: 'Closed', format: (value) => dayOf(Boolean(value)) },",
    "  { key: 'closed', label: 'Closed', format: dayOf, filter: { type: 'select', options: [{ value: 'true', label: t('x.closed') }, { value: 'false', label: t('x.open') }] } },",
    "  { key: 'paid', label: 'Paid', cell: 'active', exportOptions: [{ value: 'true', label: t('x.paidOnes') }] },",
    "  { key: 'on', label: 'On', toggle: { label: (row) => row.name } },",
    "  { key: 'on', label: 'On', cell: 'switch' },",
    "  { key: 'is_default', label: 'Default', cell: 'default' },",
    "  { key: 'is_default', label: 'Default', cell: 'default', exportOptions: [{ value: 'true', label: t('x.default') }, { value: 'false', label: '' }] },",
    "  { key: 'kind', label: 'Kind', cell: 'active', exportOptions: KINDS.map((value) => ({ value, label: t(`x.${value}`) })) },",
    ']);',
    '</script>',
    '<template>',
    '  <DataTable :table="table" :columns="columns">',
    "    <template #active=\"{ row }\"><span>{{ row.is_active ? $t('x.yes') : $t('x.no') }}</span></template>",
    "    <template #switch=\"{ row }\"><ion-toggle :checked=\"row.on\" :aria-label=\"$t('x.on')\" /></template>",
    "    <template #default=\"{ row }\"><StatusPill v-if=\"row.is_default\" :label=\"$t('x.default')\" /></template>",
    '  </DataTable>',
    '</template>',
  ].join('\n');
  const words = new Map(
    Object.entries({
      'x.yes': 'Yes',
      'x.no': 'No',
      'x.on': 'On',
      'x.showActive': 'Active ones',
      'x.showInactive': 'Inactive ones',
      'x.closed': 'Closed',
      'x.open': 'Open',
      'x.paidOnes': 'Paid ones',
      'x.default': 'Default',
    }),
  );
  const english: Language = { name: 'en', words: (key) => words.get(key), yesNo: ['Yes', 'No'] };

  it('finds the yes or no columns whose file would say other words than their table, and only those', () => {
    const path = `${HUB}/apps/x/frontend/pages/Made.vue`;
    const fields = yesNoFields(new Map([[path, page]])).get(path)!;
    expect([...fields].sort()).toEqual(['closed', 'is_active', 'is_default', 'kind', 'on', 'paid']);
    expect(otherWords(page, path, fields, [english])).toEqual([
      '8 is_active: [en] the file says «Active ones», «Inactive ones», the table «Yes», «No»',
      '9 is_active: [en] the file says «Active ones», «Inactive ones», the table «Yes», «No»',
      '11 closed: [en] the file says «Yes», «No», the table «Closed», «Open»',
      '13 paid: [en] the file says «Paid ones», the table «Yes», «No»',
      '16 is_default: [en] the file says «Yes», «No», the table «Default»',
      '18 kind: [en] the words of its options cannot be read',
    ]);
  });

  it('lets a column judged by hand off for what was judged, and for nothing else it comes to say', () => {
    const expense = 'apps/expense/frontend/components/ExpenseList.vue:127 paid: [es]';
    expect(excused(`${expense} the words of its options cannot be read`)).toBe(true);
    expect(excused(`${expense} the file says «Pago», the table «Pagada», «Pendiente»`)).toBe(false);
    const choosing = 'apps/modifier/frontend/pages/GroupsPage.vue:61 min_choices: [es]';
    expect(excused(`${choosing} the file says «Obligatorio», the table «Obligatorio (mín. {min})», «Opcional», «máx. {max}»`)).toBe(true);
    expect(excused(`${choosing} the file says «Elección», the table «Obligatorio (mín. {min})», «Opcional», «máx. {max}»`)).toBe(false);
    expect(excused('apps/x/frontend/pages/Made.vue:8 is_active: [en] the words of its options cannot be read')).toBe(false);
  });

  it('reads the Spanish Yes and No of the file from the server’s catalogue', () => {
    expect(spanishYesNo()).toEqual(['Sí', 'No']);
  });

  it('every yes or no column of every table that downloads says in the file what its table says, in English and Spanish', async () => {
    const frontends = hubFrontends({ ui: false });
    const listed = await Promise.all(frontends.map(async ({ app, dir }) => ({ app, dir, files: await frontendSources(dir).catch(() => []) })));
    const all = listed.flatMap(({ app, dir, files }) => files.filter((file) => file.endsWith('.vue')).map((file) => ({ app, dir, file })));
    const read = await readTexts(all.map(({ file }) => file));
    const tables = all.map((one, index) => ({ ...one, text: read[index] })).filter(({ file, text }) => downloads(text, file));
    const fields = yesNoFields(new Map(tables.map(({ file, text }) => [file, text])));
    const languages = new Map<string, Language[]>();
    for (const { app, dir } of tables) {
      if (languages.has(app)) continue;
      const [en, es] = (await readTexts([`${dir}/locale/en.json`, `${dir}/locale/es.json`])).map((text) => flatten(JSON.parse(text)));
      languages.set(app, [
        { name: 'en', words: (key) => en.get(key), yesNo: ['Yes', 'No'] },
        { name: 'es', words: (key) => es.get(key), yesNo: spanishYesNo() },
      ]);
    }
    const found = tables.flatMap(({ app, file, text }) =>
      otherWords(text, file, fields.get(file)!, languages.get(app)!).map((hole) => `${file.slice(HUB.length + 1)}:${hole}`),
    );
    expect(tables.length).toBeGreaterThan(50);
    expect([...fields.values()].reduce((sum, one) => sum + one.size, 0)).toBeGreaterThan(20);
    expect(found.filter((hole) => !excused(hole))).toEqual([]);
    expect(Object.keys(BY_HAND).filter((one) => !found.some((hole) => columnOf(hole) === one && excused(hole))), 'judged now: take them off BY_HAND').toEqual([]);
  }, NO_CLOCK);
});
