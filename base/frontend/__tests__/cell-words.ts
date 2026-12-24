// What a table's cell says when its row holds no value, read from the code that paints it: the words of the catalogue
// («Unassigned») or another field of the row (the file's name for an expense with no supplier yet). A dash says nothing.
// And which fields of its row it paints from. It follows the functions a cell calls, in its component or in the modules
// of its app.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import ts from 'typescript';

import { bare } from './frontend-sources';

/** A piece of code and where it is, to find what it names; `text` gives the words of a key of the catalogue. */
export interface Scope {
  file: ts.SourceFile;
  path: string;
  text: (key: string) => string | undefined;
}

/** What an expression may give: the row's value, words instead of it, or a dash. */
export type Said = 'value' | 'words' | 'dash';

const FOLLOWED = 4;
const DASH = /^[—–-]?$/;

const wordsOf = (text: string | undefined): Said => (DASH.test((text ?? 'words').trim()) ? 'dash' : 'words');

/** The code `text` of the file at `path` as a scope of its own. */
export function scopeOf(path: string, text: string, words: Scope['text']): Scope {
  return { file: ts.createSourceFile(path.replace(/\.vue$/, '.ts'), text, ts.ScriptTarget.Latest, true), path, text: words };
}

function functionIn(file: ts.SourceFile, name: string): ts.FunctionLikeDeclaration | undefined {
  for (const statement of file.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) return statement;
    if (!ts.isVariableStatement(statement)) continue;
    const held = statement.declarationList.declarations.find((one) => ts.isIdentifier(one.name) && one.name.text === name)?.initializer;
    const value = held && bare(held);
    if (value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value))) return value;
  }
  return undefined;
}

function moduleOf(name: string, { file, path }: Scope): string | undefined {
  const from = file.statements.find(
    (statement): statement is ts.ImportDeclaration =>
      ts.isImportDeclaration(statement) &&
      !!statement.importClause?.namedBindings &&
      ts.isNamedImports(statement.importClause.namedBindings) &&
      statement.importClause.namedBindings.elements.some((element) => element.name.text === name),
  );
  if (!from || !ts.isStringLiteral(from.moduleSpecifier) || !from.moduleSpecifier.text.startsWith('.')) return undefined;
  const base = resolve(dirname(path), from.moduleSpecifier.text);
  return [`${base}.ts`, join(base, 'index.ts')].find((candidate) => existsSync(candidate));
}

/** The function `name` of `scope`, its own or imported from a module of the app, and the scope it is written in. */
function functionNamed(name: string, scope: Scope): [ts.FunctionLikeDeclaration, Scope] | undefined {
  const own = functionIn(scope.file, name);
  if (own) return [own, scope];
  const path = moduleOf(name, scope);
  if (!path) return undefined;
  const there = scopeOf(path, readFileSync(path, 'utf8'), scope.text);
  const found = functionIn(there.file, name);
  return found && [found, there];
}

function returned(fn: ts.FunctionLikeDeclaration): ts.Expression[] {
  if (!fn.body) return [];
  if (!ts.isBlock(fn.body)) return [fn.body];
  const found: ts.Expression[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) return;
    if (ts.isReturnStatement(node) && node.expression) found.push(node.expression);
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(fn.body, visit);
  return found;
}

const calledAs = (call: ts.CallExpression): string => {
  const callee = bare(call.expression);
  return ts.isIdentifier(callee) ? callee.text : '';
};

function saidByCall(call: ts.CallExpression, scope: Scope, depth: number): Said[] {
  const name = calledAs(call);
  const [first, values] = call.arguments;
  if (name === 't' || name === '$t') {
    return [first && !values && ts.isStringLiteralLike(first) ? wordsOf(scope.text(first.text)) : 'value'];
  }
  const found = name && depth > 0 ? functionNamed(name, scope) : undefined;
  return found ? saidByFunction(found[0], found[1], depth - 1) : ['value'];
}

/** A field of the row, as it is or tidied (`row.name.trim()`). */
function isField(node: ts.Expression): boolean {
  const expression = bare(node);
  if (ts.isCallExpression(expression)) return ts.isPropertyAccessExpression(expression.expression) && isField(expression.expression.expression);
  return ts.isPropertyAccessExpression(expression);
}

/** What stands in for a value that is missing: another field counts as words, the row's own value is not there. */
function inItsPlace(node: ts.Expression, scope: Scope, depth: number): Said[] {
  return isField(node) ? ['words'] : said(node, scope, depth);
}

/** What `node`, painted in a cell, may say. */
export function said(node: ts.Expression, scope: Scope, depth = FOLLOWED): Said[] {
  const expression = bare(node);
  if (ts.isStringLiteralLike(expression)) return [wordsOf(expression.text)];
  if (ts.isConditionalExpression(expression)) {
    return [...said(expression.whenTrue, scope, depth), ...said(expression.whenFalse, scope, depth)];
  }
  if (ts.isBinaryExpression(expression)) {
    const { kind } = expression.operatorToken;
    const either = kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.QuestionQuestionToken;
    return either ? [...said(expression.left, scope, depth), ...inItsPlace(expression.right, scope, depth)] : ['value'];
  }
  return ts.isCallExpression(expression) ? saidByCall(expression, scope, depth) : ['value'];
}

export function saidByFunction(fn: ts.FunctionLikeDeclaration, scope: Scope, depth = FOLLOWED): Said[] {
  return returned(fn).flatMap((expression) => said(expression, scope, depth));
}

/** What the `format` of a column may say: a function written there, or one named. */
export function saidByFormat(format: ts.Expression, scope: Scope): Said[] {
  const value = bare(format);
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return saidByFunction(value, scope);
  const found = ts.isIdentifier(value) ? functionNamed(value.text, scope) : undefined;
  return found ? saidByFunction(...found) : ['value'];
}

/** Whether a cell that may say `outcomes` says something where its row holds no value. */
export const standsInForNothing = (outcomes: readonly Said[]): boolean => outcomes.includes('words') && outcomes.includes('value');

const isRow = (node: ts.Expression, row: string): boolean => {
  const expression = bare(node);
  return ts.isIdentifier(expression) && expression.text === row;
};

/** The fields of the row a function reads when it is handed the whole row as its argument `at`; what it cannot follow
 *  (no function of the component or its app, or one that takes the row apart), by its name. */
function readByCall(call: ts.CallExpression, at: number, scope: Scope, depth: number): string[] {
  const name = calledAs(call);
  const found = name && depth > 0 ? functionNamed(name, scope) : undefined;
  const parameter = found?.[0].parameters[at]?.name;
  if (!found?.[0].body || !parameter || !ts.isIdentifier(parameter)) return [`${name || 'a function'}(…)`];
  return fieldsRead(found[0].body, parameter.text, found[1], depth - 1);
}

/** The fields of the row named `row` that `node` reads (`row.status`), also through the functions it hands the whole row
 *  to (`shownStatus(row)`). */
export function fieldsRead(node: ts.Node, row: string, scope: Scope, depth = FOLLOWED): string[] {
  const found = new Set<string>();
  const visit = (current: ts.Node): void => {
    if (ts.isPropertyAccessExpression(current) && isRow(current.expression, row)) {
      found.add(current.name.text);
      return;
    }
    if (ts.isCallExpression(current)) {
      current.arguments.forEach((argument, at) => {
        if (isRow(argument, row)) readByCall(current, at, scope, depth).forEach((field) => found.add(field));
      });
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return [...found];
}

/** The template of the key of a translation `node` makes, if it is one: `t(`invoice.status.${code}`)`. */
export function keyTemplate(node: ts.Node): ts.TemplateExpression | undefined {
  if (!ts.isCallExpression(node) || !['t', '$t'].includes(calledAs(node))) return undefined;
  const [key] = node.arguments;
  return key && ts.isTemplateExpression(key) ? key : undefined;
}

/** The fields of the row named `row` the key of a translation is worked out from in `node` (`row.status` in
 *  `t(`invoice.status.${row.status}`)`), also inside the functions it hands the whole row to: what picks the words, not a
 *  detail painted beside them. With `head`, only the keys that start so: the words of one closed list. */
export function keyedBy(node: ts.Node, row: string, scope: Scope, head?: string, depth = FOLLOWED): string[] {
  const found = new Set<string>();
  const visit = (current: ts.Node): void => {
    const key = keyTemplate(current);
    if (key && (head === undefined || key.head.text === head)) {
      key.templateSpans.forEach((span) => fieldsRead(span.expression, row, scope, depth).forEach((field) => found.add(field)));
    } else if (!key && ts.isCallExpression(current) && depth > 0) {
      const there = functionNamed(calledAs(current), scope);
      current.arguments.forEach((argument, at) => {
        const parameter = there?.[0].parameters[at]?.name;
        if (!isRow(argument, row) || !there?.[0].body || !parameter || !ts.isIdentifier(parameter)) return;
        keyedBy(there[0].body, parameter.text, there[1], head, depth - 1).forEach((field) => found.add(field));
      });
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return [...found];
}

/** The fields of its row the `format` of a column works its words out from: those its second argument picks them by. */
export function keyedByFormat(format: ts.Expression, scope: Scope, head?: string): string[] {
  const value = bare(format);
  const found: [ts.FunctionLikeDeclaration, Scope] | undefined =
    ts.isArrowFunction(value) || ts.isFunctionExpression(value) ? [value, scope] : ts.isIdentifier(value) ? functionNamed(value.text, scope) : undefined;
  const row = found?.[0].parameters[1]?.name;
  return found?.[0].body && row && ts.isIdentifier(row) ? keyedBy(found[0].body, row.text, found[1], head) : [];
}
