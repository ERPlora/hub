// A window leaves the page only once Ionic has closed it. While a window is up, Ionic hides the screen underneath from a
// screen reader (`aria-hidden` on the root outlet) and stops the page scrolling, and gives both back when it closes the
// window. A window mounted with a `v-if` on its own open state is taken out the moment it is told to close, before Ionic
// closes it, and the screen stays hidden until a reload (hub#4017: «Vouchers with no customer» and six more). Such a
// window stays in from its opening until its `didDismiss` with `useWindowMount`. This guard reads the templates of base,
// of each app and of the shared `ui`, and fails on a window (an Ionic overlay, or a component whose outermost element is
// one) whose `v-if`, or the `v-if` of an element around it, reads what its open binding reads, and on a component that is a
// window always open, which only the `v-if` of whoever mounts it can take out (hub#4738).
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { ATTRIBUTE, DIRECTIVE, ELEMENT, type TemplateNode, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const KEEP_IT =
  'a window leaves the page only once Ionic has closed it: keep it in with useWindowMount (base/frontend/lib/window-mount.ts) ' +
  'and its @did-dismiss, not with a v-if on its own open state';

/** Ionic's overlays that hide the screen underneath while they are up (a toast does not). */
const OVERLAYS = ['ion-modal', 'IonModal', 'ion-popover', 'IonPopover', 'ion-alert', 'IonAlert', 'ion-action-sheet', 'IonActionSheet', 'ion-loading', 'IonLoading'];
const OPEN = new Set(['open', 'is-open', 'isOpen']);
const CONDITIONS = new Set(['if', 'else-if']);
const LITERALS = new Set(['true', 'false', 'null', 'undefined']);

/** A window of a template with an open binding: its line, and whether a `v-if` takes it out with its open state. */
export interface WindowRead {
  line: number;
  leavesOpen: boolean;
}

const outermost = (root: TemplateNode | undefined): TemplateNode | undefined => root?.children?.find((child) => child.type === ELEMENT);

/** The windows among `sources` (`[file, template]`): Ionic's overlays and every component whose outermost element is
 *  one, also through another. */
export function windowTags(sources: [string, TemplateNode | undefined][]): Set<string> {
  const tags = new Set(OVERLAYS);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [file, root] of sources) {
      const tag = file.split('/').pop()!.replace(/\.vue$/, '');
      if (!file.endsWith('.vue') || tags.has(tag) || !tags.has(outermost(root)?.tag ?? '')) continue;
      tags.add(tag);
      grew = true;
    }
  }
  return tags;
}

/** The paths an expression reads (`order`, `state.open`), strings and literals left out. */
export function paths(expression: string): string[] {
  const words = expression.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '').match(/[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*/g) ?? [];
  return words.map((path) => path.replace(/\?\./g, '.')).filter((path) => !LITERALS.has(path));
}

const related = (a: string, b: string): boolean => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);

/** What each `computed` of a component reads (`viewOpen` → `viewing`), a ref's `.value` left out. */
export function computedReads(text: string, name: string): Map<string, string[]> {
  const reads = new Map<string, string[]>();
  for (const { code } of scriptBlocks(text, name)) {
    const file = ts.createSourceFile(`${name}.ts`, code, ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node): void => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isCallExpression(node.initializer)) {
        const call = node.initializer;
        const read = paths(call.arguments.map((argument) => argument.getText(file)).join(' ')).map((path) => path.replace(/\.value\b/g, ''));
        if (call.expression.getText(file) === 'computed') reads.set(node.name.text, read);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return reads;
}

/** The paths `open` reads, also through the computed values it names. */
function opensBy(open: string, derived: Map<string, string[]>): string[] {
  const found = new Set(paths(open));
  for (const path of found) for (const read of derived.get(path.split('.')[0]) ?? []) found.add(read);
  return [...found];
}

function condition(node: TemplateNode): string | undefined {
  return node.props?.find((prop) => prop.type === DIRECTIVE && CONDITIONS.has(prop.name))?.exp?.content;
}

/** The open binding of a window: `v-model:open`, `:open`, `:is-open`; `true` when written as a plain attribute. */
function openBinding(node: TemplateNode): string | undefined {
  for (const prop of node.props ?? []) {
    if (prop.type === ATTRIBUTE && OPEN.has(prop.name)) return 'true';
    if (prop.type === DIRECTIVE && ['model', 'bind'].includes(prop.name) && OPEN.has(prop.arg?.content ?? '')) return prop.exp?.content ?? '';
  }
  return undefined;
}

/** Whether one of `conditions` takes out a window opened by `open`: it reads what `open` reads, or the window is
 *  always open and the condition alone decides it. */
function leavesOpen(conditions: string[], open: string, derived: Map<string, string[]>): boolean {
  const opens = opensBy(open, derived);
  if (conditions.length && open.trim() === 'true') return true;
  return conditions.some((written) => paths(written).some((path) => opens.some((other) => related(path, other))));
}

/** Each window of `root` with an open binding, `tags` being the windows and `derived` the component's computed values,
 *  and whether it leaves with its open state. A component that is a window always open leaves with the `v-if` of
 *  whoever mounts it: its own template says nothing else. */
export function windowsOf(root: TemplateNode | undefined, tags: Set<string>, derived = new Map<string, string[]>()): WindowRead[] {
  const found: WindowRead[] = [];
  const whole = outermost(root);
  const visit = (node: TemplateNode, around: string[]): void => {
    const own = node.type === ELEMENT ? condition(node) : undefined;
    const conditions = own === undefined ? around : [...around, own];
    const open = node.type === ELEMENT && tags.has(node.tag ?? '') ? openBinding(node) : undefined;
    if (open !== undefined) found.push({ line: node.loc.start.line, leavesOpen: (node === whole && open.trim() === 'true') || leavesOpen(conditions, open, derived) });
    for (const child of node.children ?? []) visit(child, conditions);
  };
  if (root) visit(root, []);
  return found;
}

const template = (text: string, name: string) => (name.endsWith('.vue') ? templateRoot(text, name) : undefined);

/** The windows of the hub's frontends, the components whose template could not be read, and each window read with an
 *  open binding, as `<path>:<line>` by app. */
async function hubWindows() {
  const sources: [string, TemplateNode | undefined][] = [];
  const unread: string[] = [];
  const derived = new Map<string, Map<string, string[]>>();
  await findingsByApp(hubFrontends({ ui: true }), (text, name) => {
    const root = template(text, name);
    if (!root && /<template\b/.test(text)) unread.push(name);
    if (root) derived.set(name, computedReads(text, name));
    sources.push([name, root]);
    return [];
  });
  const tags = windowTags(sources);
  const templates = new Map(sources);
  const read = (keep: (window: WindowRead) => boolean) =>
    findingsByApp(hubFrontends({ ui: true }), (_, name) => windowsOf(templates.get(name), tags, derived.get(name)).filter(keep).map((window) => window.line));
  return { tags, unread, read };
}

const parse = (body: string) => templateRoot(`<template>\n  <div>\n${body}\n  </div>\n</template>\n`, 'Page.vue');
const WINDOWS = new Set([...OVERLAYS, 'FormModal', 'OrphansSheet', 'StaffPicker']);
const leaving = (body: string) => windowsOf(parse(body), WINDOWS).filter((window) => window.leavesOpen).map((window) => window.line);

describe('guardrail: a window leaves the page only once Ionic has closed it', () => {
  it('finds a window taken out with its own open state, also read through a value, a negation or a property', () => {
    expect(leaving('    <OrphansSheet v-if="orphansOpen" v-model:open="orphansOpen" />')).toEqual([3]);
    expect(leaving('    <FormModal v-if="detailOpen && shown" v-model:open="detailOpen" />')).toEqual([3]);
    expect(leaving('    <StaffPicker v-if="picking" :open="!!picking" :mode="picking.mode" />')).toEqual([3]);
    expect(leaving('    <ion-modal v-if="state.editing" :is-open="state.editing.open" />')).toEqual([3]);
    expect(leaving('    <ion-popover v-else-if="menu" :is-open="menu !== null" />')).toEqual([3]);
  });

  it('finds it also under an element whose v-if reads its open state, and an always-open window with a v-if', () => {
    expect(leaving('    <template v-if="restoreOpen">\n      <FormModal v-model:open="restoreOpen" />\n    </template>')).toEqual([4]);
    expect(leaving('    <FormModal v-if="asking" :open="true" />')).toEqual([3]);
    expect(leaving('    <IonModal v-if="asking" is-open />')).toEqual([3]);
  });

  it('finds a component that is a window always open: whoever mounts it decides when it leaves', () => {
    const always = templateRoot('<template>\n  <FormModal :open="true"><p>{{ charge }}</p></FormModal>\n</template>\n', 'LinkModal.vue');
    expect(windowsOf(always, WINDOWS)).toEqual([{ line: 2, leavesOpen: true }]);
    const told = templateRoot('<template>\n  <FormModal v-model:open="open"><p>{{ charge }}</p></FormModal>\n</template>\n', 'LinkModal.vue');
    expect(windowsOf(told, WINDOWS)).toEqual([{ line: 2, leavesOpen: false }]);
  });

  it('lets be a window kept in until it has closed, or whose v-if reads something else than its open state', () => {
    expect(leaving('    <OrphansSheet v-if="orphansMounted" v-model:open="orphansOpen" @did-dismiss="orphansDismissed" />')).toEqual([]);
    expect(leaving('    <FormModal v-if="salesOf" v-model:open="salesOpen" />')).toEqual([]);
    expect(leaving('    <FormModal v-if="props.order" :open="props.open" />')).toEqual([]);
    expect(leaving('    <FormModal v-if="canManage" v-model:open="formOpen" />\n    <FormModal :open="true" />')).toEqual([]);
    expect(leaving('    <div v-if="open">\n      <p>{{ open }}</p>\n    </div>')).toEqual([]);
  });

  it('follows an open state computed from what the v-if reads', () => {
    const component = (script: string, window: string) =>
      [`<script setup lang="ts">`, script, '</script>', '', '<template>', '  <div>', `    ${window}`, '  </div>', '</template>', ''].join('\n');
    const opensWithViewing = component(
      ['const viewing = ref<string | null>(null);', 'const viewOpen = computed({ get: () => viewing.value !== null, set: (open) => (viewing.value = open ? viewing.value : null) });'].join('\n'),
      '<FormModal v-if="viewing" v-model:open="viewOpen" />',
    );
    const leavingIn = (text: string) => windowsOf(templateRoot(text, 'Page.vue'), WINDOWS, computedReads(text, 'Page.vue')).filter((window) => window.leavesOpen);
    expect(leavingIn(opensWithViewing).map((window) => window.line)).toEqual([8]);
    const otherwise = component('const salesOpen = computed(() => props.shown && !busy.value);', '<FormModal v-if="salesOf" v-model:open="salesOpen" />');
    expect(leavingIn(otherwise)).toEqual([]);
  });

  it('a string in a condition is no path it reads', () => {
    expect(paths("mode === 'open' && order?.id")).toEqual(['mode', 'order.id']);
  });

  it('finds the components that are a window, also through another, and not one that only opens one', () => {
    const root = (body: string) => templateRoot(`<template>\n  ${body}\n</template>\n`, 'X.vue');
    const tags = windowTags([
      ['ui/Sheet.vue', root('<ion-modal :is-open="open"><slot /></ion-modal>')],
      ['sale/Picker.vue', root('<!-- the till -->\n  <Sheet v-model:open="open"><p>{{ x }}</p></Sheet>')],
      ['sale/Page.vue', root('<div><Picker v-model:open="picking" /></div>')],
      ['sale/menu.ts', undefined],
    ]);
    expect([...tags].filter((tag) => !OVERLAYS.includes(tag)).sort()).toEqual(['Picker', 'Sheet']);
  });

  it('reads the windows of the hub: the shared ones, the till’s sheets and the pages’ own, with their open state', async () => {
    const { tags, unread, read } = await hubWindows();
    expect(unread).toEqual([]);
    expect(['FormModal', 'PaperModal', 'ConfirmDialog', 'PosSheet', 'SheetModal', 'OrphansSheet', 'TicketDetailModal'].filter((tag) => !tags.has(tag))).toEqual([]);
    const all = Object.values(await read(() => true)).flat();
    expect(all.filter((where) => where.startsWith('apps/service/frontend/pages/PackagesPage.vue:')).length).toBeGreaterThanOrEqual(5);
    expect(all.length).toBeGreaterThan(300);
  }, NO_CLOCK);

  it('none is left in base, the apps or @erplora/ui', async () => {
    const { read } = await hubWindows();
    expect(await read((window) => window.leavesOpen), KEEP_IT).toEqual({});
  }, NO_CLOCK);
});
