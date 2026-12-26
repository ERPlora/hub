// How the guardrail over the actions of a list's rows (row-action-answers.ts) reads a component's code: what each call of
// it is (a command of the SDK, a notice, another screen, or a function of the hub, wherever its composable keeps it) and
// the operations a command runs.
import { dirname, join } from 'node:path';

import ts from 'typescript';

import { scriptBlocks } from '../../base/frontend/__tests__/frontend-sources';
import type { Reader } from './form-modal-field-names';

/** A name bound by `const x = …` or, with its key, by `const { key: x } = …`. */
interface Binding {
  value: ts.Expression;
  key?: string;
}

/** The code of a component or of a module of the hub. */
export interface Code {
  path: string;
  functions: Map<string, ts.Node>;
  bindings: Map<string, Binding>;
  /** What it imports, by its name here: the module (from the hub's root, or a package's name) and its name there. */
  imports: Map<string, { from: string; name: string }>;
  /** The components it paints from a `.vue` of the hub, by their tag. */
  components: Map<string, string>;
}

export type Target = { kind: 'command' } | { kind: 'answer' } | { kind: 'function'; code: Code; node: ts.Node };

const TOASTS = new Set(['toastSuccess', 'toastWarning', 'toastInfo', 'toast']);
const GOES = new Set(['push', 'replace', 'back']);

const read = new WeakMap<Reader, Map<string, Code | undefined>>();

function importsOf(path: string, node: ts.ImportDeclaration, code: Code): void {
  const written = (node.moduleSpecifier as ts.StringLiteral).text;
  const from = written.startsWith('.') ? join(dirname(path), written) : written;
  const clause = node.importClause;
  if (clause?.name && from.endsWith('.vue')) code.components.set(clause.name.text, from);
  if (!clause?.namedBindings || !ts.isNamedImports(clause.namedBindings)) return;
  for (const { name, propertyName } of clause.namedBindings.elements) code.imports.set(name.text, { from, name: (propertyName ?? name).text });
}

function bind(node: ts.VariableDeclaration, code: Code): void {
  const value = node.initializer;
  if (!value) return;
  if (ts.isIdentifier(node.name)) {
    if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) code.functions.set(node.name.text, value);
    else code.bindings.set(node.name.text, { value });
  } else if (ts.isObjectBindingPattern(node.name)) {
    for (const { name, propertyName } of node.name.elements) {
      if (ts.isIdentifier(name)) code.bindings.set(name.text, { value, key: (propertyName ?? name).getText() });
    }
  }
}

function build(path: string, source: string): Code {
  const code: Code = { path, functions: new Map(), bindings: new Map(), imports: new Map(), components: new Map() };
  const text = scriptBlocks(source, path).map((block) => block.code).join('\n');
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) importsOf(path, node, code);
    else if (ts.isFunctionDeclaration(node) && node.name) code.functions.set(node.name.text, node);
    else if (ts.isVariableDeclaration(node)) bind(node, code);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(`${path}.ts`, text, ts.ScriptTarget.Latest, true));
  return code;
}

/** The code at `path` (a `.vue`, a module without its extension, or a folder with its index), read once. */
export function codeOf(path: string, readFile: Reader): Code | undefined {
  const known = read.get(readFile) ?? new Map<string, Code | undefined>();
  read.set(readFile, known);
  if (!known.has(path)) {
    const file = [path, `${path}.ts`, join(path, 'index.ts')].find((each) => /\.(?:vue|ts)$/.test(each) && readFile(each) !== undefined);
    known.set(path, file ? build(file, readFile(file)!) : undefined);
  }
  return known.get(path);
}

const functionOf = (code: Code | undefined, name: string): Target | undefined => {
  const node = code?.functions.get(name);
  return code && node ? { kind: 'function', code, node } : undefined;
};

/** The function `key` of what the composable called in `value` hands back. */
function handedBack(code: Code, { value, key }: Required<Binding>, readFile: Reader): Target | undefined {
  if (!ts.isCallExpression(value) || !ts.isIdentifier(value.expression)) return undefined;
  const composable = value.expression.text;
  const imported = code.imports.get(composable);
  if (imported) return functionOf(codeOf(imported.from, readFile), key);
  return code.functions.has(composable) ? functionOf(code, key) : undefined;
}

const isCall = (value: ts.Expression, name: string): boolean => ts.isCallExpression(value) && value.expression.getText() === name;

function named(code: Code, name: string, readFile: Reader): Target | undefined {
  const own = functionOf(code, name);
  if (own) return own;
  const imported = code.imports.get(name);
  if (imported) return TOASTS.has(imported.name) ? { kind: 'answer' } : functionOf(codeOf(imported.from, readFile), imported.name);
  const bound = code.bindings.get(name);
  if (!bound?.key) return undefined;
  if (bound.key === 'run' && isCall(bound.value, 'useCommand')) return { kind: 'command' };
  return handedBack(code, { value: bound.value, key: bound.key }, readFile);
}

/** What the callee `callee` of `code` is, or nothing when it is none of what is followed. */
export function resolve(code: Code, callee: ts.Expression, readFile: Reader): Target | undefined {
  if (ts.isParenthesizedExpression(callee)) return resolve(code, callee.expression, readFile);
  if (ts.isConditionalExpression(callee)) return resolve(code, callee.whenTrue, readFile) ?? resolve(code, callee.whenFalse, readFile);
  if (ts.isIdentifier(callee)) return named(code, callee.text, readFile);
  if (!ts.isPropertyAccessExpression(callee)) return undefined;
  const of = callee.expression;
  const bound = ts.isIdentifier(of) ? code.bindings.get(of.text) : undefined;
  const member = callee.name.text;
  if (bound && !bound.key && isCall(bound.value, 'useRouter')) return GOES.has(member) ? { kind: 'answer' } : undefined;
  const handed = bound && !bound.key ? handedBack(code, { value: bound.value, key: member }, readFile) : undefined;
  return handed ?? (member === 'run' ? { kind: 'command' } : undefined);
}

const OPERATION = /^[a-z_]+(?:\.(?:[a-z_]+|\$\{[^}]*\})){2}$/;

/** What a composable also names beside its commands: the reads of its list and of a row. */
const READS = /\.(?:list|get|detail)$/;

/** The operations `call` may run: those the binding of what it calls, or else of what it is given, names; one made with
 *  the kind of row (`schedule.${kind}.delete`) as it is written. */
export function operationsOf(code: Code, call: ts.Node): string[] {
  if (!ts.isCallExpression(call)) return namedIn(code, call);
  const called = namedIn(code, call.expression);
  return called.length > 0 ? called : call.arguments.flatMap((given) => namedIn(code, given));
}

function namedIn(code: Code, from: ts.Node): string[] {
  const found = new Set<string>();
  const seen = new Set<string>();
  const visit = (node: ts.Node): void => {
    const text = ts.isStringLiteral(node) ? node.text : ts.isTemplateExpression(node) ? node.getText().slice(1, -1) : '';
    if (OPERATION.test(text) && !READS.test(text)) found.add(text);
    if (ts.isIdentifier(node) && !seen.has(node.text)) {
      seen.add(node.text);
      const bound = code.bindings.get(node.text);
      if (bound) visit(bound.value);
    }
    ts.forEachChild(node, visit);
  };
  visit(from);
  return [...found];
}

/** The function `node` is in, by its name. */
export function nameOf(node: ts.Node): string {
  for (let each = node.parent; each; each = each.parent) {
    if (ts.isFunctionDeclaration(each) && each.name) return each.name.text;
    if (ts.isVariableDeclaration(each) && ts.isIdentifier(each.name)) return each.name.text;
  }
  return 'run';
}
