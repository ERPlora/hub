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
export function functionNamed(name: string, scope: Scope): [ts.FunctionLikeDeclaration, Scope] | undefined {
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

/** A row under the name `row` in the code of `scope`, its functions followed up to `depth` more deep. */
export interface RowIn {
  row: string;
  scope: Scope;
  depth: number;
}

/** The row named `row` in the code of `scope`, its functions followed as deep as a cell's words are. */
export const rowIn = (row: string, scope: Scope): RowIn => ({ row, scope, depth: FOLLOWED });

const isRow = (node: ts.Expression, row: string): boolean => {
  const expression = bare(node);
  return ts.isIdentifier(expression) && expression.text === row;
};

/** The body of the function a call hands the whole row to as its argument `at`, with the row as it is named in there;
 *  none where it cannot be followed: no function of the component or its app, one that takes the row apart, or too deep. */
function intoCall(call: ts.CallExpression, at: number, where: RowIn): [ts.ConciseBody, RowIn] | undefined {
  const found = where.depth > 0 ? functionNamed(calledAs(call), where.scope) : undefined;
  const parameter = found?.[0].parameters[at]?.name;
  if (!found?.[0].body || !parameter || !ts.isIdentifier(parameter)) return undefined;
  return [found[0].body, { row: parameter.text, scope: found[1], depth: where.depth - 1 }];
}

/** The access the code goes on with after `node` (`.number` after `row.bill?` or `row.bill!`), unless it calls a method
 *  of it (`row.note.trim()`). */
function readOn(node: ts.Node): ts.PropertyAccessExpression | undefined {
  let current = node;
  while (ts.isNonNullExpression(current.parent)) current = current.parent;
  const next = current.parent;
  if (!ts.isPropertyAccessExpression(next) || next.expression !== current) return undefined;
  return ts.isCallExpression(next.parent) && next.parent.expression === next ? undefined : next;
}

/** The path inside the row that `access` (`row.bill`) leads to: `bill.number` in `row.bill?.number`. */
function pathFrom(access: ts.PropertyAccessExpression): string {
  const parts = [access.name.text];
  for (let next = readOn(access); next; next = readOn(next)) parts.push(next.name.text);
  return parts.join('.');
}

/** The fields of the row that `node` reads, a field inside another by its path (`bill.number` in `row.bill?.number`),
 *  also through the functions it hands the whole row to (`shownStatus(row)`); a function it cannot follow, by its name. */
export function pathsRead(node: ts.Node, where: RowIn): string[] {
  const found = new Set<string>();
  const visit = (current: ts.Node): void => {
    if (ts.isPropertyAccessExpression(current) && isRow(current.expression, where.row)) {
      found.add(pathFrom(current));
      return;
    }
    if (ts.isCallExpression(current)) {
      current.arguments.forEach((argument, at) => {
        if (!isRow(argument, where.row)) return;
        const inside = intoCall(current, at, where);
        (inside ? pathsRead(...inside) : [`${calledAs(current) || 'a function'}(…)`]).forEach((field) => found.add(field));
      });
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return [...found];
}

/** The fields of the row that `node` reads (`row.status`), as `pathsRead` finds them but each by its own name only. */
export const fieldsRead = (node: ts.Node, where: RowIn): string[] => [...new Set(pathsRead(node, where).map((path) => path.split('.')[0]))];

/** The template of the key of a translation `node` makes, if it is one: `t(`invoice.status.${code}`)`. */
export function keyTemplate(node: ts.Node): ts.TemplateExpression | undefined {
  if (!ts.isCallExpression(node) || !['t', '$t'].includes(calledAs(node))) return undefined;
  const [key] = node.arguments;
  return key && ts.isTemplateExpression(key) ? key : undefined;
}

/** The fields of the row the key of a translation is worked out from in `node` (`row.status` in
 *  `t(`invoice.status.${row.status}`)`), also inside the functions it hands the whole row to: what picks the words, not a
 *  detail painted beside them. With `head`, only the keys that start so: the words of one closed list. */
export function keyedBy(node: ts.Node, where: RowIn, head?: string): string[] {
  const found = new Set<string>();
  const visit = (current: ts.Node): void => {
    const key = keyTemplate(current);
    if (key && (head === undefined || key.head.text === head)) {
      key.templateSpans.forEach((span) => fieldsRead(span.expression, where).forEach((field) => found.add(field)));
    } else if (!key && ts.isCallExpression(current)) {
      current.arguments.forEach((argument, at) => {
        const inside = isRow(argument, where.row) ? intoCall(current, at, where) : undefined;
        if (inside) keyedBy(inside[0], inside[1], head).forEach((field) => found.add(field));
      });
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return [...found];
}

/** The function a column's `format` is: written there, or one named; and the scope it is written in. */
function formatFunction(format: ts.Expression, scope: Scope): [ts.FunctionLikeDeclaration, Scope] | undefined {
  const value = bare(format);
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return [value, scope];
  return ts.isIdentifier(value) ? functionNamed(value.text, scope) : undefined;
}

/** The fields of its row the `format` of a column works its words out from: those its second argument picks them by. */
export function keyedByFormat(format: ts.Expression, scope: Scope, head?: string): string[] {
  const found = formatFunction(format, scope);
  const row = found?.[0].parameters[1]?.name;
  return found?.[0].body && row && ts.isIdentifier(row) ? keyedBy(found[0].body, rowIn(row.text, found[1]), head) : [];
}

/** The fields of its row, each by its path, a function of the row alone paints from (a column's `identity.subtitle`,
 *  `secondary` or `tags`): its first argument's. */
export function readByRow(painter: ts.Expression, scope: Scope): string[] {
  const found = formatFunction(painter, scope);
  const row = found?.[0].parameters[0]?.name;
  return found?.[0].body && row && ts.isIdentifier(row) ? pathsRead(found[0].body, rowIn(row.text, found[1])) : [];
}

/** The fields of its row, each by its path, the `format` of a column paints from (its second argument's), and whether
 *  it paints its value (its first argument), the column's own field. */
export function readByFormat(format: ts.Expression, scope: Scope): { fields: string[]; value: boolean } {
  const found = formatFunction(format, scope);
  const body = found?.[0].body;
  if (!body) return { fields: [], value: false };
  const [value, row] = found[0].parameters.map((parameter) => parameter.name);
  const fields = row && ts.isIdentifier(row) ? pathsRead(body, rowIn(row.text, found[1])) : [];
  let paints = false;
  const visit = (node: ts.Node): void => {
    paints ||= !!value && ts.isIdentifier(value) && ts.isIdentifier(node) && node.text === value.text;
    if (!paints) ts.forEachChild(node, visit);
  };
  visit(body);
  return { fields, value: paints };
}
