// A list in a window loads its next rows on a phone only when Ionic's infinite scroll finds what scrolls around it: an
// `ion-content`, or a box with the class `ion-content-scroll-host`. Without either, the list stays at its first page and
// the console says «<ion-infinite-scroll> must be used inside ion-content.» (hub#4062). `FormModal` needs nothing: the
// table takes its body. This guard reads the templates of base, of each app and of the shared `ui`, and fails on any
// other window with a table inside, its own or one of the components it paints, and nothing around it that scrolls.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { ELEMENT, elements, propOf, type TemplateNode, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const GIVE_IT =
  'a table in a window goes inside an ion-content, or a box that scrolls with the class ion-content-scroll-host, or its next rows never load on a phone';

const MODALS = new Set(['ion-modal', 'IonModal']);
const TABLES = new Set(['DataTable', 'ServerTable']);
const CONTENT = new Set(['ion-content', 'IonContent']);
const HOST = /(^|\s)ion-content-scroll-host(\s|$)/;

/** Each component read, by its file, and the files of each component's name. */
interface Templates {
  byFile: Map<string, TemplateNode>;
  byName: Map<string, string[]>;
}

function indexed(byFile: Map<string, TemplateNode>): Templates {
  const byName = new Map<string, string[]>();
  for (const file of byFile.keys()) {
    const name = file.split('/').pop()!.replace(/\.vue$/, '');
    byName.set(name, [...(byName.get(name) ?? []), file]);
  }
  return { byFile, byName };
}

/** The frontend a file is of: a component's name says which one it is only within its own frontend. */
const frontend = (file: string): string => /(?:^|\/)(apps\/[^/]+|packages\/ui|base)\//.exec(file)?.[1] ?? '';

const scrolls = (node: TemplateNode): boolean => CONTENT.has(node.tag ?? '') || (node.tag === 'div' && HOST.test(propOf(node, 'class') ?? ''));

/** The template `tag` names, read from `file`: a component of its own frontend, or else of base or `ui`. */
function templateOf(tag: string, file: string, templates: Templates): [string, TemplateNode] | undefined {
  const named = templates.byName.get(tag) ?? [];
  const path = named.find((one) => frontend(one) === frontend(file)) ?? named.find((one) => !frontend(one).startsWith('apps/'));
  return path === undefined ? undefined : [path, templates.byFile.get(path)!];
}

/** Whether a table under `node` (of `file`) has nothing around it that scrolls, also through the components it paints. */
function looseTable(node: TemplateNode, file: string, templates: Templates, seen: ReadonlySet<string> = new Set()): boolean {
  if (node.type === ELEMENT) {
    if (scrolls(node) || node.tag === 'FormModal' || MODALS.has(node.tag ?? '')) return false;
    if (TABLES.has(node.tag ?? '')) return true;
    const painted = templateOf(node.tag ?? '', file, templates);
    if (painted && !seen.has(painted[0]) && looseTable(painted[1], painted[0], templates, new Set([...seen, painted[0]]))) return true;
  }
  return (node.children ?? []).some((child) => looseTable(child, file, templates, seen));
}

/** Whether what a window made of its own (`PosSheet`) is given, its default slot, falls in nothing that scrolls. */
function looseSlot(root: TemplateNode): boolean {
  const visit = (node: TemplateNode): boolean =>
    !(node.type === ELEMENT && scrolls(node)) && ((node.tag === 'slot' && propOf(node, 'name') === undefined) || (node.children ?? []).some(visit));
  return visit(root);
}

const outermost = (root: TemplateNode): TemplateNode | undefined => root.children?.find((child) => child.type === ELEMENT);

/** The lines of `file` where a window holds a table with nothing around it that scrolls. */
export function windowsWithLooseTables(file: string, templates: Templates): number[] {
  const root = templates.byFile.get(file);
  if (!root) return [];
  return [...elements({ ...root, type: 0 })]
    .filter((node) => {
      const own = MODALS.has(node.tag ?? '') ? undefined : templateOf(node.tag ?? '', file, templates)?.[1];
      const isWindow = own ? MODALS.has(outermost(own)?.tag ?? '') && node.tag !== 'FormModal' && looseSlot(own) : MODALS.has(node.tag ?? '');
      return isWindow && (node.children ?? []).some((child) => looseTable(child, file, templates));
    })
    .map((node) => node.loc.start.line);
}

describe('guardrail: a table in a window has around it what scrolls', () => {
  const read = (files: Record<string, string>): Templates =>
    indexed(new Map(Object.entries(files).map(([file, inside]) => [file, templateRoot(`<template>\n${inside}\n</template>`, file)!])));
  const loose = (inside: string, others: Record<string, string> = {}) => windowsWithLooseTables('apps/x/Page.vue', read({ 'apps/x/Page.vue': inside, ...others }));

  it('finds a window whose table has nothing around it that scrolls', () => {
    expect(loose('<ion-modal><div><DataTable /></div></ion-modal>')).toEqual([2]);
    expect(loose('<IonModal><template #default><ServerTable /></template></IonModal>')).toEqual([2]);
  });

  it('finds it through the components the window paints, of its own app', () => {
    const lines = { 'apps/x/Lines.vue': '<section><DataTable /></section>', 'apps/y/Lines.vue': '<p>Two</p>' };
    expect(loose('<ion-modal><Lines /></ion-modal>', lines)).toEqual([2]);
    expect(windowsWithLooseTables('apps/y/Page.vue', read({ 'apps/y/Page.vue': '<ion-modal><Lines /></ion-modal>', ...lines }))).toEqual([]);
  });

  it('finds it in a window of the app’s own, unless that window puts what it is given in what scrolls', () => {
    const inSheet = '<Sheet><DataTable /></Sheet>';
    expect(loose(inSheet, { 'apps/x/Sheet.vue': '<ion-modal><div><slot /></div></ion-modal>' })).toEqual([2]);
    expect(loose(inSheet, { 'apps/x/Sheet.vue': '<ion-modal><ion-content><slot /></ion-content></ion-modal>' })).toEqual([]);
  });

  it('lets be a table inside what scrolls, one in a FormModal, one of the page and a window without one', () => {
    expect(loose('<ion-modal><ion-content><DataTable /></ion-content></ion-modal>')).toEqual([]);
    expect(loose('<ion-modal><div class="lines ion-content-scroll-host"><DataTable /></div></ion-modal>')).toEqual([]);
    expect(loose('<FormModal><DataTable /></FormModal>', { 'packages/ui/FormModal.vue': '<ion-modal><slot /></ion-modal>' })).toEqual([]);
    expect(loose('<div><DataTable /><ion-modal><p /></ion-modal></div>')).toEqual([]);
  });

  it('none is left in base, the apps or @erplora/ui', async () => {
    const byFile = new Map<string, TemplateNode>();
    await findingsByApp(hubFrontends({ ui: true }), (text, file) => {
      const root = file.endsWith('.vue') ? templateRoot(text, file) : undefined;
      if (root) byFile.set(file, root);
      return [];
    });
    const templates = indexed(byFile);
    const windows = [...byFile.values()].flatMap((root) => [...elements({ ...root, type: 0 })]).filter((node) => MODALS.has(node.tag ?? ''));
    expect(windows.length, 'the windows of the hub are read').toBeGreaterThan(10);
    expect(await findingsByApp(hubFrontends({ ui: true }), (_, file) => windowsWithLooseTables(file, templates)), GIVE_IT).toEqual({});
  }, NO_CLOCK);
});
