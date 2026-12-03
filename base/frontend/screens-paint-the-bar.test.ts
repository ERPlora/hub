// Every screen a route opens in the shell's frame paints the shell's bar (`AppPage`), which carries Back on every screen
// but Home: a new screen cannot be born without its way back. A screen with its own frame (`meta.chrome: false`) and a
// piece that is no screen (`meta.background`) are left out.
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, HUB, hubFrontends } from './__tests__/frontend-sources';

const property = (node: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined =>
  node.properties.find(
    (prop): prop is ts.PropertyAssignment => ts.isPropertyAssignment(prop) && prop.name.getText() === name,
  )?.initializer;

/** The `.vue` a route's `component: () => import('…')` opens. */
function importedPage(route: ts.ObjectLiteralExpression): string | undefined {
  const component = property(route, 'component');
  if (!component || !ts.isArrowFunction(component) || !ts.isCallExpression(component.body)) return undefined;
  const call = component.body;
  const [source] = call.arguments;
  if (call.expression.kind !== ts.SyntaxKind.ImportKeyword || !source || !ts.isStringLiteral(source)) return undefined;
  return source.text.endsWith('.vue') ? source.text : undefined;
}

function ownFrame(route: ts.ObjectLiteralExpression): boolean {
  const meta = property(route, 'meta');
  if (!meta || !ts.isObjectLiteralExpression(bare(meta))) return false;
  const flags = bare(meta) as ts.ObjectLiteralExpression;
  return (
    property(flags, 'chrome')?.kind === ts.SyntaxKind.FalseKeyword ||
    property(flags, 'background')?.kind === ts.SyntaxKind.TrueKeyword
  );
}

/** Each page a routes file opens in the shell's frame, as its route imports it. */
export function framedPages(text: string): string[] {
  const file = ts.createSourceFile('routes.ts', text, ts.ScriptTarget.Latest, true);
  const pages: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const page = importedPage(node);
      if (page && !ownFrame(node)) pages.push(page);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return pages;
}

describe('framedPages', () => {
  it("lists the pages a route opens in the shell's frame, not those with their own nor a background piece", () => {
    const routes = `export default [
      { path: '/demo/items', component: () => import('./pages/ItemListPage.vue'), meta: { auth: true } },
      { path: '/login', component: () => import('./pages/LoginPage.vue'), meta: { auth: false, chrome: false } },
      { path: '/x/host', component: () => import('./components/Host.vue'), meta: { auth: true, background: true } },
      { path: '/demo', redirect: '/demo/items' },
    ];`;
    expect(framedPages(routes)).toEqual(['./pages/ItemListPage.vue']);
  });
});

describe("every screen paints the shell's bar, and with it Back", () => {
  const pages = hubFrontends({ ui: false }).flatMap(({ dir }) => {
    const routes = join(dir, 'routes.ts');
    return existsSync(routes) ? framedPages(readFileSync(routes, 'utf8')).map((page) => join(dir, page)) : [];
  });

  it('reads the routes of base and of every app', () => {
    expect(pages.length).toBeGreaterThan(80);
  });

  it('each one is an AppPage', () => {
    const missing = pages.filter((page) => !/<AppPage\b/.test(readFileSync(page, 'utf8')));
    expect(missing.map((page) => relative(HUB, page))).toEqual([]);
  });
});
