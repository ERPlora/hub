// What a table's cell says when its row holds no value, read from the code that paints it: the words of the catalogue
// («Unassigned») or another field of the row (the file's name for an expense with no supplier yet). A dash says nothing.
// It follows the functions a cell calls, in its component or in the modules of its app.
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
