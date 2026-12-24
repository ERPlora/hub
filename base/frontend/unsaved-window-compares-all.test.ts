// A window that asks «Discard changes?» before it closes with something unsaved (useUnsavedFormOnOpen) knows it holds
// something by comparing what its fields hold now with what they held when it opened. A field left out of that
// comparison closes the window without asking and loses what was typed or chosen in it: «Adjust the tip» compared only
// its reason, and a new amount alone was lost on «Cancel» (hub#3933). This guard reads the components of base and of
// each app: every value a field of a guarded window edits (its `v-model`, or what its input or change handler assigns
// from the field's value, also through a function of the component) is among what the window's guard compares,
// directly or through the computed values and functions it reads. A guard whose window cannot be found fails as well:
// none goes unread. Only the fields listed in NOTHING_TO_LOSE, by file and value and why, are left out on purpose; the
// list only shrinks: an entry whose field is compared fails too.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { relative } from 'node:path';

import { findingsByApp, HUB, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const COMPARE_IT =
  'every value a field of a window edits is among what its useUnsavedFormOnOpen compares, so closing it with only that field changed asks «Discard changes?»';

const NOTHING_TO_LOSE: Record<string, string> = {
  'apps/combo/frontend/components/BulkAddModal.vue category': 'a filter that narrows the dishes to pick from: closing loses no dish picked',
};

/** The guards that compare a window's fields with a snapshot; their second argument is what the fields hold now. */
const GUARDS = new Set(['useUnsavedFormOnOpen', 'useUnsavedForm']);
const STATE = new Set(['ref', 'shallowRef', 'reactive', 'shallowReactive']);
const EDITS = /^(ion-input|ion-change|ionInput|ionChange|input|change|update:[\w-]+)$/;
const ELEMENT = /<([A-Za-z][\w-]*)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const SEARCH = /^(ion-searchbar|IonSearchbar)$/;
/** What a `v-model:<name>` binds that is not a value filled in: a window, a search, which part shows, a field's report. */
const NOT_FILLED = new Set(['open', 'search', 'term', 'tab', 'view', 'empty']);
const ATTRIBUTE = /(?:^|\s)(?:v-model(?::([\w-]+))?|(?:@|v-on:)([\w:.-]+))="([^"]*)"/g;

/** A value a field edits, as the path of the state it lands in (`form.amount`; a ref's `.value` left out). */
export interface UncomparedField {
  line: number;
  path: string;
}

type Declarations = Map<string, ts.Node>;

const isFunction = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node);

/** The path `node` reads, from its root name through the properties read of it, without a ref's `.value`. */
function pathOf(node: ts.Node): string | null {
  const names: string[] = [];
  let current = node;
  while (ts.isPropertyAccessExpression(current) || ts.isNonNullExpression(current) || ts.isParenthesizedExpression(current)) {
    if (ts.isPropertyAccessExpression(current)) names.unshift(current.name.text);
    current = current.expression;
  }
  if (!ts.isIdentifier(current)) return null;
  return [current.text, ...names.filter((name) => name !== 'value')].join('.');
}

/** Whether `node`, an identifier, reads a value: not a property's name nor a name being declared. */
function reads(node: ts.Identifier): boolean {
  const parent = node.parent;
  if ((ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent)) && parent.name === node) return false;
  return !((ts.isParameter(parent) || ts.isVariableDeclaration(parent) || ts.isBindingElement(parent)) && parent.name === node);
}

/** The outermost property read of `node`, an identifier: where its path ends. */
function chainTop(node: ts.Identifier): ts.Node {
  let top: ts.Node = node;
  while ((ts.isPropertyAccessExpression(top.parent) || ts.isNonNullExpression(top.parent)) && top.parent.expression === top) top = top.parent;
  return top;
}

function declarationsOf(file: ts.SourceFile): Declarations {
  const found: Declarations = new Map();
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) found.set(node.name.text, node.initializer);
    if (ts.isFunctionDeclaration(node) && node.name) found.set(node.name.text, node);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const holdsState = (node: ts.Node): boolean =>
  ts.isCallExpression(node) && ts.isIdentifier(node.expression) && STATE.has(node.expression.text);

/** What `node` reads, as paths, also through the computed values and functions of the component it reads. */
function compared(node: ts.Node, declarations: Declarations, seen = new Set<string>()): Set<string> {
  const paths = new Set<string>();
  const visit = (child: ts.Node): void => {
    if (ts.isIdentifier(child) && reads(child)) {
      const path = pathOf(chainTop(child));
      if (path) paths.add(path);
      const declared = declarations.get(child.text);
      if (declared && !holdsState(declared) && !seen.has(child.text)) {
        seen.add(child.text);
        for (const deeper of compared(declared, declarations, seen)) paths.add(deeper);
      }
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return paths;
}

/** Whether `node` reads one of `names`. */
function mentions(node: ts.Node, names: Set<string>): boolean {
  if (ts.isIdentifier(node) && names.has(node.text) && reads(node)) return true;
  return ts.forEachChild(node, (child) => mentions(child, names) || undefined) ?? false;
}

/** The name a property of an object literal is set by, when it is `[name]` and `name` was handed a string. */
const keyNamed = (property: ts.ObjectLiteralElementLike, named: Map<string, string>): string[] => {
  const key = property.name && ts.isComputedPropertyName(property.name) && ts.isIdentifier(property.name.expression) ? named.get(property.name.expression.text) : undefined;
  return key === undefined ? [] : [key];
};

/** What an assignment sets from `given`: its path or, set by a name it was handed (`[field]`), the path of that name. */
function assignmentPaths(node: ts.Node, given: Set<string>, named: Map<string, string>): string[] {
  if (!ts.isBinaryExpression(node) || node.operatorToken.kind !== ts.SyntaxKind.EqualsToken || !mentions(node.right, given)) return [];
  const path = pathOf(node.left);
  if (!path) return [];
  const keys = ts.isObjectLiteralExpression(node.right) ? node.right.properties.flatMap((property) => keyNamed(property, named)) : [];
  return keys.length ? keys.map((key) => `${path}.${key}`) : [path];
}

/** The parameters of a function that a call hands `given` (all of them, to a handler that only names it), and the
 *  strings it hands the others. */
function handedTo(declared: ts.FunctionLikeDeclaration, args: ts.NodeArray<ts.Expression> | undefined, given: Set<string>) {
  const handed = new Set<string>();
  const named = new Map<string, string>();
  declared.parameters.forEach((parameter, index) => {
    if (!ts.isIdentifier(parameter.name)) return;
    const arg = args?.[index];
    if (!args || (arg && mentions(arg, given))) handed.add(parameter.name.text);
    if (arg && ts.isStringLiteralLike(arg)) named.set(parameter.name.text, arg.text);
  });
  return { handed, named };
}

/** What a function of the component that `node` calls (or that the handler `handler` only names) assigns from what the
 *  call hands it of `given`. */
function callPaths(node: ts.Node, handler: ts.Node, declarations: Declarations, given: Set<string>, seen: Set<string>): string[] {
  const named = ts.isExpressionStatement(node) && ts.isIdentifier(node.expression) && node.parent === handler;
  const called = ts.isCallExpression(node) ? node.expression : named ? (node as ts.ExpressionStatement).expression : null;
  if (!called || !ts.isIdentifier(called) || seen.has(called.text)) return [];
  const declared = declarations.get(called.text);
  if (!declared || !isFunction(declared) || !declared.body) return [];
  const { handed, named: names } = handedTo(declared, ts.isCallExpression(node) ? node.arguments : undefined, given);
  return handed.size ? assigned(declared.body, declarations, handed, names, new Set([...seen, called.text])) : [];
}

/** The paths a handler's code assigns from the value the field hands it (`$event`, or the parameters of a function of
 *  the component it calls with it); what it sets besides (a loading flag, a warning) is not the field's value. A field
 *  a function sets by a name it is handed (`set('amount', …)` doing `form.value = { ...form.value, [field]: value }`)
 *  lands in that name. */
function assigned(node: ts.Node, declarations: Declarations, given: Set<string>, named = new Map<string, string>(), seen = new Set<string>()): string[] {
  const paths: string[] = [];
  const visit = (child: ts.Node): void => {
    paths.push(...assignmentPaths(child, given, named), ...callPaths(child, node, declarations, given, seen));
    ts.forEachChild(child, visit);
  };
  visit(node);
  return paths;
}

/** The paths a field element edits: its `v-model`s (not a window's `v-model:open`, nor another of NOT_FILLED) and what
 *  its handlers assign; the field is compared when any of them is. A search box only narrows a list: it fills nothing
 *  in. */
function edited(tag: string, attributes: string, declarations: Declarations): string[] {
  if (SEARCH.test(tag)) return [];
  return [...attributes.matchAll(ATTRIBUTE)].flatMap(([, modelArgument, event, code]) => {
    const expression = ts.createSourceFile('field.ts', code, ts.ScriptTarget.Latest, true);
    if (event === undefined) {
      if (modelArgument && NOT_FILLED.has(modelArgument)) return [];
      const statement = expression.statements[0];
      const path = statement && ts.isExpressionStatement(statement) ? pathOf(statement.expression) : null;
      return path ? [path] : [];
    }
    return EDITS.test(event) ? assigned(expression, declarations, new Set(['$event'])) : [];
  });
}

const covers = (comparedPaths: Set<string>, path: string): boolean =>
  [...comparedPaths].some((seen) => seen === path || path.startsWith(`${seen}.`) || seen.startsWith(`${path}.`));

const WINDOW = /<(FormModal|ConfirmDialog|ion-modal|IonModal)\b((?:"[^"]*"|[^>"])*)>([\s\S]*?)<\/\1>/g;
/** The window that only asks for a name: its field is its own `v-model:name`. */
const NAME_WINDOW = /<NameModal\b((?:"[^"]*"|[^>"])*)\/>/g;
const TEMPLATE = /<template\b[^>]*>([\s\S]*)<\/template>/;

/** The window a guard asks for: the one whose testid is the guard's first argument or, in a component with a single
 *  window whose testid is not written out, that one. A component with no window is the body of one that lives in its
 *  parent: its whole template. */
function windowOf(text: string, inside: ts.Expression, declarations: Declarations): { body: string; at: number } | null {
  const named = ts.isIdentifier(inside) ? declarations.get(inside.text) : undefined;
  const literal = ts.isStringLiteralLike(inside) ? inside.text : named && ts.isStringLiteralLike(named) ? named.text : null;
  const wanted = [
    ...(literal === null ? [] : [` testid="${literal}"`, ` data-testid="${literal}"`]),
    ...(ts.isIdentifier(inside) ? [` :testid="${inside.text}"`, ` :data-testid="${inside.text}"`] : []),
  ];
  const windows = [
    ...[...text.matchAll(WINDOW)].map((window) => ({
      attributes: ` ${window[2]}`,
      body: window[3],
      at: (window.index ?? 0) + window[0].lastIndexOf(window[3]),
    })),
    ...[...text.matchAll(NAME_WINDOW)].map((window) => ({ attributes: ` ${window[1]}`, body: window[0], at: window.index ?? 0 })),
  ];
  const whole = windows.length ? null : TEMPLATE.exec(text);
  if (whole) return { body: whole[1], at: whole.index + whole[0].indexOf(whole[1]) };
  const asked = windows.find(({ attributes }) => wanted.some((testid) => attributes.includes(testid)));
  const unnamed = windows.filter(({ attributes }) => !/\s(data-)?testid="/.test(attributes));
  return asked ?? (windows.length === 1 && unnamed.length === 1 ? windows[0] : null);
}

/** The fields of the guarded windows of a component whose edited value its guard does not compare; a guard whose
 *  window is not found is given too, by what it names, so that none goes unread. */
export function uncomparedFields(text: string, name: string): UncomparedField[] {
  if (!name.endsWith('.vue') || ![...GUARDS].some((guard) => text.includes(`${guard}(`))) return [];
  return scriptBlocks(text, name).flatMap(({ code, offset }) => {
    const file = ts.createSourceFile(`${name}.ts`, code, ts.ScriptTarget.Latest, true);
    const declarations = declarationsOf(file);
    const found: UncomparedField[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && GUARDS.has(node.expression.text) && node.arguments.length >= 2) {
        const window = windowOf(text, node.arguments[0], declarations);
        const comparedPaths = compared(node.arguments[1], declarations);
        if (!window) found.push({ line: offset + file.getLineAndCharacterOfPosition(node.getStart()).line + 1, path: node.arguments[0].getText() });
        for (const field of window ? window.body.matchAll(ELEMENT) : []) {
          const line = text.slice(0, window!.at + (field.index ?? 0)).split('\n').length;
          const paths = edited(field[1], field[2], declarations);
          if (paths.length && !paths.some((path) => covers(comparedPaths, path))) found.push({ line, path: paths[0] });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    return found;
  });
}

const listed = (name: string, path: string): boolean => Object.keys(NOTHING_TO_LOSE).some((kept) => kept === `${name} ${path}`);

const unlisted = (text: string, name: string): number[] =>
  uncomparedFields(text, name)
    .filter(({ path }) => !listed(relative(HUB, name), path))
    .map(({ line }) => line);

describe('guardrail: a window that asks before closing with something unsaved compares every field it edits', () => {
  const component = (guard: string, ...fields: string[]) =>
    [
      '<script setup lang="ts">',
      "const amount = shallowRef('');",
      "const reason = shallowRef('');",
      "const form = shallowRef({ sale: '', method: '' });",
      'function set(field, value) { form.value = { ...form.value, [field]: value }; loading.value = true; }',
      'const typed = computed(() => ({ amount: amount.value, reason: reason.value }));',
      `const canDismiss = ${guard};`,
      '</script>',
      '<template>',
      '  <FormModal v-model:open="open" testid="adjust" :can-dismiss="canDismiss" @submit="save">',
      ...fields,
      '  </FormModal>',
      '</template>',
    ].join('\n');
  const ONLY_REASON = "useUnsavedFormOnOpen('adjust', () => reason.value, open)";
  const AMOUNT = '    <MoneyInput v-model="amount" />';
  const REASON = '    <ion-textarea :value="reason" @ion-input="reason = String($event.detail.value ?? \'\')" />';
  const SALE = '    <ion-input :value="form.sale" @ion-input="set(\'sale\', $event.detail.value)" />';

  it('finds a field whose value the guard does not compare, by its v-model or by what its handler assigns', () => {
    expect(uncomparedFields(component(ONLY_REASON, AMOUNT, REASON), 'Adjust.vue')).toEqual([{ line: 11, path: 'amount' }]);
    const picks = '    <Combo :model-value="member" @update:model-value="member = $event" />';
    expect(uncomparedFields(component(ONLY_REASON, picks, REASON), 'Pick.vue')).toEqual([{ line: 11, path: 'member' }]);
    const snapshot = "useUnsavedForm('adjust', () => reason.value, () => '')";
    expect(uncomparedFields(component(snapshot, AMOUNT, REASON), 'Snapshot.vue')).toEqual([{ line: 11, path: 'amount' }]);
  });

  it('follows a field set through a function by the name it hands it, and not what the function sets besides', () => {
    const guard = "useUnsavedFormOnOpen('adjust', () => `${form.value.sale}`, open)";
    const method = '    <ion-select :value="form.method" @ion-change="set(\'method\', $event.detail.value)" />';
    expect(uncomparedFields(component(guard, SALE, method), 'Record.vue')).toEqual([{ line: 12, path: 'form.method' }]);
  });

  it('a field that saves at once, setting only its own progress, holds nothing unsaved', () => {
    const saves = component(ONLY_REASON, '    <ion-toggle @ion-change="publish($event.detail.checked)" />', REASON).replace(
      '</script>',
      'function publish(on) { saving.value = true; void command.run({ on }); }\n</script>',
    );
    expect(uncomparedFields(saves, 'Saves.vue')).toEqual([]);
  });

  const dialog = (tag: string, testid: string) =>
    ['<script setup lang="ts">', `const ok = ${ONLY_REASON};`, '</script>', '<template>', `  <${tag} ${testid}>`, AMOUNT, `  </${tag}>`, '</template>'].join('\n');

  it('reads the window the guard names, also a ConfirmDialog or a sheet by its data-testid, or the only one unnamed', () => {
    expect(uncomparedFields(dialog('ConfirmDialog', 'testid="adjust"'), 'Confirm.vue')).toEqual([{ line: 6, path: 'amount' }]);
    expect(uncomparedFields(dialog('ion-modal', 'data-testid="adjust"'), 'Sheet.vue')).toEqual([{ line: 6, path: 'amount' }]);
    expect(uncomparedFields(dialog('FormModal', ':testid="`adjust-${kind}`"'), 'Step.vue')).toEqual([{ line: 6, path: 'amount' }]);
  });

  it('reads the name a NameModal asks for, which is its own field', () => {
    const asks = (compared: string) =>
      ['<script setup lang="ts">', `useUnsavedFormOnOpen('rename', () => ${compared}, open);`, '</script>', '<template>', '  <NameModal v-model:open="open" v-model:name="title" testid="rename" />', '</template>'].join('\n');
    expect(uncomparedFields(asks('other.value'), 'Rename.vue')).toEqual([{ line: 5, path: 'title' }]);
    expect(uncomparedFields(asks('title.value'), 'Rename.vue')).toEqual([]);
  });

  it('reads the whole body of a window that lives in its parent, and says the guard whose window it cannot find', () => {
    expect(uncomparedFields(dialog('div', 'class="body"'), 'Body.vue')).toEqual([{ line: 6, path: 'amount' }]);
    expect(uncomparedFields(dialog('FormModal', 'testid="other"'), 'Other.vue')).toEqual([{ line: 2, path: "'adjust'" }]);
  });

  it('lets be a guard that compares every field, also through a computed value or the whole form', () => {
    expect(uncomparedFields(component("useUnsavedFormOnOpen('adjust', typed, open)", AMOUNT, REASON), 'Typed.vue')).toEqual([]);
    expect(uncomparedFields(component("useUnsavedFormOnOpen('adjust', () => [amount.value, reason.value], open)", AMOUNT, REASON), 'Both.vue')).toEqual([]);
    expect(uncomparedFields(component("useUnsavedFormOnOpen('adjust', () => form.value, open)", SALE), 'Whole.vue')).toEqual([]);
  });

  it('a search box, a search term or a window opened from it are not filled in', () => {
    const searches = ['    <ion-searchbar :value="query" @ion-input="query = $event.detail.value" />', '    <CustomerPicker v-model:term="term" />'];
    expect(uncomparedFields(component(ONLY_REASON, ...searches, '    <SubSheet v-model:open="more" />'), 'Search.vue')).toEqual([]);
  });

  it('every field left out on purpose still is', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), (text, name) =>
      uncomparedFields(text, name)
        .filter(({ path }) => listed(relative(HUB, name), path))
        .map(({ line }) => line),
    );
    const kept = Object.values(found).flat().map((where) => where.split(':')[0]);
    expect(Object.keys(NOTHING_TO_LOSE).filter((entry) => !kept.includes(entry.split(' ')[0]))).toEqual([]);
  }, NO_CLOCK);

  it('none is left in base or the apps', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), unlisted), COMPARE_IT).toEqual({});
  }, NO_CLOCK);
});
