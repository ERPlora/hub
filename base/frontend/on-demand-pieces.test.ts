// A piece that a screen mounts from another app, or from base, and that loads in a file of its own when it is needed:
// a step of the charge (Tips' row in Sales), a panel of the Home, a card of System, a tool of the lists, a block of the
// customer's card, the cash session's window over the charge, the Hub's files in a file picker. After a deploy an open
// page still asks for the old file, the server answers 404, and the piece used to vanish without a word until the page
// was reloaded by hand (hub#5006, after hub#4880 and hub#4622). Every such piece goes through `loadedComponent`
// (`lib/app-components.ts`), which loads the page again with the new version and otherwise lets its screen say what did
// not load. This guard reads every frontend source of the Hub (base's and each app's) for a component loaded on demand
// any other way: `defineAsyncComponent`, a `.vue` imported on demand outside a route (the router recovers a screen) or
// a lazy `import.meta.glob` of components whose loaders never reach `loadedComponent`. The page's own start
// (`frontend/main.ts`) is not read: what it loads before the app mounts is the start guard's.
import { relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends, linesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

/** The common piece: the one place that makes a component loaded on demand. */
const COMMON_PIECE = 'base/frontend/lib/app-components.ts';

/** The pieces that are no component a screen mounts but code it imports on demand to open over it, and recover on their
 *  own with the same check of the server (`reloadAfresh`), by file, each with why. */
const OWN_RECOVERY: Readonly<Record<string, string>> = {
  'base/frontend/lib/approval.ts': 'The approval dialog is opened with Ionic’s modalController, not mounted in a template.',
};

const callee = (node: ts.CallExpression): string | null => (ts.isIdentifier(node.expression) ? node.expression.text : null);

function isDefineAsync(node: ts.Node): boolean {
  return ts.isCallExpression(node) && callee(node) === 'defineAsyncComponent';
}

function isVueImport(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node) || node.expression.kind !== ts.SyntaxKind.ImportKeyword) return false;
  const [argument] = node.arguments;
  return !!argument && ts.isStringLiteralLike(argument) && argument.text.endsWith('.vue');
}

/** `() => import('….vue')` as a route's `component` (the router recovers it) or as the loader `loadedComponent` takes. */
function isRecoveredImport(node: ts.CallExpression): boolean {
  let arrow: ts.Node = node.parent;
  while (ts.isParenthesizedExpression(arrow)) arrow = arrow.parent;
  if (!ts.isArrowFunction(arrow)) return false;
  const holder = arrow.parent;
  if (ts.isPropertyAssignment(holder)) return holder.name.getText() === 'component';
  return ts.isCallExpression(holder) && callee(holder) === 'loadedComponent' && holder.arguments[0] === arrow;
}

const globbed = (pattern: ts.Expression): boolean =>
  (ts.isStringLiteralLike(pattern) && pattern.text.endsWith('.vue')) ||
  (ts.isArrayLiteralExpression(pattern) && pattern.elements.some(globbed));

const eager = (options: ts.Expression | undefined): boolean =>
  !!options &&
  ts.isObjectLiteralExpression(options) &&
  options.properties.some((p) => ts.isPropertyAssignment(p) && p.name.getText() === 'eager' && p.initializer.kind === ts.SyntaxKind.TrueKeyword);

function isLazyComponentGlob(node: ts.Node): boolean {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false;
  if (node.expression.getText() !== 'import.meta.glob') return false;
  const [pattern, options] = node.arguments;
  return !!pattern && globbed(pattern) && !eager(options);
}

const callsTo = (name: string) => (node: ts.Node) => ts.isCallExpression(node) && callee(node) === name;

/** The lines of `text` (the file `name`, from the hub's root) that load a component on demand past `loadedComponent`.
 *  Every import of an app's `routes.ts` is a screen, which the router recovers. */
export function unrecoveredLines(text: string, name: string): number[] {
  if (name === COMMON_PIECE) return [];
  const importsFreely = name in OWN_RECOVERY || name.endsWith('/routes.ts');
  const handsToTheCommonPiece = linesWhere(text, name, callsTo('loadedComponent')).length > 0;
  const lines = linesWhere(
    text,
    name,
    (node) =>
      isDefineAsync(node) ||
      (isVueImport(node) && !importsFreely && !isRecoveredImport(node)) ||
      (isLazyComponentGlob(node) && !handsToTheCommonPiece),
  );
  return [...new Set(lines)].sort((a, b) => a - b);
}

const unrecovered = (text: string, file: string) => unrecoveredLines(text, relative(HUB, file));
const handsToTheCommonPiece = (text: string, file: string) => linesWhere(text, file, callsTo('loadedComponent'));

describe('guardrail: a piece a screen loads on demand comes back after a deploy (on-demand-pieces)', () => {
  it('counts a component loaded on demand past the common piece, and nothing else', () => {
    const own = [
      "const Window = defineAsyncComponent(() => import('./Window.vue'));",
      "const Card = defineAsyncComponent({ loader, onError: (error, retry, fail) => fail() });",
      "const parts = await Promise.all([import('@ionic/vue'), import('../components/Dialog.vue')]);",
      "const blocks = import.meta.glob('../../../*/frontend/blocks/*.vue');",
      "const more = import.meta.glob(['./a/*.vue', './b/*.vue'], { eager: false });",
    ].join('\n');
    expect(unrecoveredLines(own, 'apps/x/frontend/lib/x.ts')).toEqual([1, 2, 3, 4, 5]);
    const through = [
      "const Window = loadedComponent(() => import('./Window.vue'), (error) => console.error(error));",
      "const Card = loadedComponent(appComponent('cash_register', 'OpenSessionModal'), warn);",
      "const routes = [{ path: '/x', component: () => import('./pages/XPage.vue') }];",
      "const library = await import('fflate');",
      "const pages = import.meta.glob(['../apps/*/frontend/routes.ts'], { eager: true });",
      "const screens = import.meta.glob('./pages/*.vue', { eager: true });",
    ].join('\n');
    expect(unrecoveredLines(through, 'apps/x/frontend/lib/x.ts')).toEqual([]);
    const screens = "const sheet = () => import('./pages/SheetPage.vue');";
    expect(unrecoveredLines(screens, 'apps/x/frontend/routes.ts')).toEqual([]);
    expect(unrecoveredLines(screens, 'apps/x/frontend/lib/sheet.ts')).toEqual([1]);
  });

  it('a lazy glob of components counts unless its loaders reach the common piece', () => {
    const glob = "const blocks = import.meta.glob('../../../*/frontend/blocks/*.vue');";
    expect(unrecoveredLines(glob, 'apps/x/frontend/components/Blocks.ts')).toEqual([1]);
    expect(unrecoveredLines(`${glob}\nconst made = loadedComponent(blocks[file], warn);`, 'apps/x/frontend/components/Blocks.ts')).toEqual([]);
  });

  it('the common piece makes them, and a piece of its own recovery imports its code on demand', () => {
    expect(unrecoveredLines('defineAsyncComponent({ loader, onError });', COMMON_PIECE)).toEqual([]);
    expect(unrecoveredLines("await import('../components/ApprovalDialog.vue');", 'base/frontend/lib/approval.ts')).toEqual([]);
    expect(unrecoveredLines("defineAsyncComponent(() => import('../components/ApprovalDialog.vue'));", 'base/frontend/lib/approval.ts')).toEqual([1]);
  });

  it('reads a component’s script at its own lines', () => {
    const component = ['<script setup lang="ts">', "const Block = defineAsyncComponent(() => import('./Block.vue'));", '</script>', '<template><Block /></template>'].join('\n');
    expect(unrecoveredLines(component, 'apps/x/frontend/components/Card.vue')).toEqual([2]);
  });

  it('every piece a screen of the Hub loads on demand goes through loadedComponent', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), unrecovered)).flat();
    expect(found, 'make the component with loadedComponent (base/frontend/lib/app-components.ts): after a deploy it loads the page again, else its screen says what did not load').toEqual([]);
  }, NO_CLOCK);

  it('each piece of its own recovery asks the server as the common piece does', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), (text, file) =>
      relative(HUB, file) in OWN_RECOVERY ? linesWhere(text, file, callsTo('reloadAfresh')) : [],
    );
    expect(Object.values(found).flat().length, Object.keys(OWN_RECOVERY).join(', ')).toBeGreaterThanOrEqual(Object.keys(OWN_RECOVERY).length);
  }, NO_CLOCK);

  it('reads the pieces that load on demand: the scan is not blind', async () => {
    const pieces = Object.values(await findingsByApp(hubFrontends({ ui: false }), handsToTheCommonPiece)).flat();
    expect(pieces.length, 'the scan reads no piece that loads on demand').toBeGreaterThanOrEqual(7);
  }, NO_CLOCK);
});
