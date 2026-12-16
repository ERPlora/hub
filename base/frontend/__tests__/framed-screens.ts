// The screens of the Hub as its routes open them (screens-paint-the-bar, screens-one-back): every route of base and of
// each app that loads a page, read off its `routes.ts` without running it, and which of them open in the shell's frame
// (a screen with its own frame, `meta.chrome: false`, and a piece that is no screen, `meta.background` or `meta.topbar`,
// do not).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';

import { bare, hubFrontends } from './frontend-sources';

/** A route that loads a page: its path, the `.vue` it imports (as written) and whether it opens in the shell's frame. */
export interface ScreenRoute {
  path: string;
  page: string;
  framed: boolean;
}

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
    property(flags, 'background')?.kind === ts.SyntaxKind.TrueKeyword ||
    property(flags, 'topbar')?.kind === ts.SyntaxKind.TrueKeyword
  );
}

/** Each route of a routes file that loads a page, in the order it is written. */
export function screenRoutes(text: string): ScreenRoute[] {
  const file = ts.createSourceFile('routes.ts', text, ts.ScriptTarget.Latest, true);
  const routes: ScreenRoute[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const page = importedPage(node);
      const path = property(node, 'path');
      if (page && path && ts.isStringLiteralLike(path)) routes.push({ path: path.text, page, framed: !ownFrame(node) });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return routes;
}

/** Each page a routes file opens in the shell's frame, as its route imports it. */
export function framedPages(text: string): string[] {
  return screenRoutes(text)
    .filter((route) => route.framed)
    .map((route) => route.page);
}

/** Every route of base and of each app that loads a page, with the page as a path on disk. */
export function hubScreenRoutes(): ScreenRoute[] {
  return hubFrontends({ ui: false }).flatMap(({ dir }) => {
    const routes = join(dir, 'routes.ts');
    if (!existsSync(routes)) return [];
    return screenRoutes(readFileSync(routes, 'utf8')).map((route) => ({ ...route, page: join(dir, route.page) }));
  });
}
