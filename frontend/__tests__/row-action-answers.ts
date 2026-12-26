// What the guardrail over the actions of a list's rows reads (frontend/unseen-answers.test.ts): an action that changes a
// row and says nothing leaves whoever pressed looking at the same row when the column that changed is folded away, as on a
// phone. From the `@action` of a list and the questions it opens, each command is followed through the functions of the
// component, its composables and its dialogs, to what is said once it goes through: a toast, or another screen.
import ts from 'typescript';

import { elements, templateRoot, type TemplateNode } from '../../base/frontend/__tests__/template-ast';
import type { Reader } from './form-modal-field-names';
import { type Code, codeOf, nameOf, operationsOf, resolve, type Target } from './command-calls';

/** What the person sees whatever the list shows: a notice over the page, or the screen it goes to. */
const isAnswer = (target: Target | undefined): boolean => target?.kind === 'answer';

/** The row leaves the list, which is seen wherever it is. */
const REMOVES = /\.(?:delete|remove|discard|dismiss)$/;

/** The listeners the component that paints a dialog has on it: `emit('cancelled')` is answered by who hears it. */
interface Heard {
  code: Code;
  by: Map<string, string>;
}

interface Scan {
  readFile: Reader;
  heard?: Heard;
  found: Set<string>;
}

/** A piece of the hub's code, with the module its names are of. */
interface Place {
  code: Code;
  node: ts.Node;
}

const isFunction = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isMethodDeclaration(node);

/** An expression of a template as code of its component, so its names resolve as the script's do. */
function expression(text: string): ts.Node {
  return ts.createSourceFile('expression.ts', `(${text})`, ts.ScriptTarget.Latest, true);
}

/** Whether what `name` tells its listener is said there. */
function heardAnswers(call: ts.CallExpression, scan: Scan, seen: Set<ts.Node>): boolean {
  const event = call.arguments[0];
  if (!scan.heard || call.expression.getText() !== 'emit' || !event || !ts.isStringLiteral(event)) return false;
  const listener = scan.heard.by.get(event.text);
  if (!listener) return false;
  const code = scan.heard.code;
  const target = /^[\w$.]+$/.test(listener) ? resolve(code, expressionOf(expression(listener)), scan.readFile) : undefined;
  if (target?.kind === 'function') return says(target, { ...scan, heard: undefined }, seen);
  return says({ code, node: expression(listener) }, { ...scan, heard: undefined }, seen);
}

function expressionOf(file: ts.Node): ts.Expression {
  const statement = (file as ts.SourceFile).statements[0] as ts.ExpressionStatement;
  return (statement.expression as ts.ParenthesizedExpression).expression;
}

/** A window of its own with what came back: `tokenOpen.value = true`. */
const opensWindow = (node: ts.Node): boolean =>
  ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && /open\.value$/i.test(node.left.getText()) && node.right.kind === ts.SyntaxKind.TrueKeyword;

/** Whether `node` says something when it runs, by itself or through what it calls; what a `catch` says is a refusal. */
function says({ code, node }: Place, scan: Scan, seen = new Set<ts.Node>()): boolean {
  if (seen.has(node)) return false;
  seen.add(node);
  if (ts.isCatchClause(node)) return false;
  if (opensWindow(node)) return true;
  if (ts.isCallExpression(node)) {
    const target = resolve(code, node.expression, scan.readFile);
    if (isAnswer(target) || heardAnswers(node, scan, seen)) return true;
    if (target?.kind === 'function' && says(target, scan, seen)) return true;
  }
  return !!ts.forEachChild(node, (child) => says({ code, node: child }, scan, seen) || undefined);
}

/** Whether the call `parent` says what `child`, one of its arguments, came back with: `changed(await run(…))`. */
function calledWith(code: Code, parent: ts.CallExpression, scan: Scan): boolean {
  const target = resolve(code, parent.expression, scan.readFile);
  return isAnswer(target) || heardAnswers(parent, scan, new Set()) || (target?.kind === 'function' && says(target, scan));
}

/** What runs after `child` inside `parent`, once `child` went through. */
function follows(parent: ts.Node, child: ts.Node): ts.Node[] {
  if (ts.isIfStatement(parent)) return parent.expression === child ? [parent.thenStatement, ...(parent.elseStatement ? [parent.elseStatement] : [])] : [];
  if (ts.isConditionalExpression(parent) || ts.isBinaryExpression(parent)) return parent.getChildren().filter((each) => each.pos >= child.end);
  if (ts.isBlock(parent) || ts.isCaseClause(parent) || ts.isSourceFile(parent)) return parent.statements.filter((each) => each.pos >= child.end);
  if (ts.isPropertyAccessExpression(parent) && parent.name.text === 'then' && ts.isCallExpression(parent.parent)) return [...parent.parent.arguments.slice(0, 1)];
  return [];
}

/** Whether what runs after `child` inside `parent` says something, and whether it leaves the function there. */
function saysNext(code: Code, [parent, child]: readonly [ts.Node, ts.Node], scan: Scan): { said: boolean; leaves: boolean } {
  const next = follows(parent, child);
  const leaving = next.findIndex((each) => ts.isReturnStatement(each));
  const run = leaving === -1 ? next : next.slice(0, leaving + 1);
  return { said: run.some((node) => says({ code, node }, scan)), leaves: leaving !== -1 };
}

const waits = (node: ts.Node): boolean => ts.isAwaitExpression(node) || ts.isReturnStatement(node);

/** Whether something is said once the call at `node` goes through, up to the function it is in; and whether that function
 *  waits for it, so its own caller may be the one that says it. What runs without waiting, or past a `return`, says
 *  nothing of it. */
function saidAfter({ code, node }: Place, scan: Scan): { said: boolean; waited: boolean } {
  let waited = false;
  let over = false;
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    waited ||= waits(parent);
    if (ts.isCallExpression(parent) && child !== parent.expression && calledWith(code, parent, scan)) return { said: true, waited };
    if (!over && (waited || ts.isPropertyAccessExpression(parent))) {
      const next = saysNext(code, [parent, child], scan);
      if (next.said) return { said: true, waited };
      over = next.leaves;
    }
    if (!isFunction(parent)) continue;
    if (!ts.isCallExpression(parent.parent)) return { said: false, waited: waited || parent.body === child };
    over = false;
  }
  return { said: false, waited };
}

/** Whether what `calls` led to is said by the function that runs it or by one that waits for it. */
function answered(calls: readonly Place[], scan: Scan): boolean {
  for (const call of [...calls].reverse()) {
    const { said, waited } = saidAfter(call, scan);
    if (said) return true;
    if (!waited) return false;
  }
  return false;
}

/** Keeps the operations of the command `calls` led to, when nobody says it went through. */
function judge(calls: readonly Place[], scan: Scan): void {
  // A command its composable was handed is named where the component calls it.
  const operations = [...calls].reverse().map((call) => operationsOf(call.code, call.node)).find((named) => named.length > 0) ?? [];
  const changes = operations.filter((operation) => !REMOVES.test(operation));
  if (operations.length > 0 && changes.length === 0) return;
  if (!answered(calls, scan)) scan.found.add(changes.join(', ') || nameOf(calls[calls.length - 1].node));
}

/** Follows every call from `node` to the commands it runs. */
function follow({ code, node }: Place, calls: readonly Place[], scan: Scan): void {
  const visit = (each: ts.Node): void => {
    if (ts.isCallExpression(each)) {
      const here = [...calls, { code, node: each }];
      const target = resolve(code, each.expression, scan.readFile);
      if (target?.kind === 'command') judge(here, scan);
      else if (target?.kind === 'function' && !calls.some((call) => call.node === each)) follow(target, here, scan);
    }
    ts.forEachChild(each, visit);
  };
  visit(node);
}

/** What a template's listener runs: the function it names, or its own code. */
function followListener(code: Code, listener: string, scan: Scan): void {
  const written = expression(listener);
  const name = /^[\w$.]+$/.test(listener) ? expressionOf(written) : undefined;
  const target = name && resolve(code, name, scan.readFile);
  if (target?.kind === 'function') follow(target, [{ code, node: name! }], scan);
  else follow({ code, node: written }, [], scan);
}

/** The listeners of `node`, by event. */
const listenersOf = (node: TemplateNode): Map<string, string> =>
  new Map((node.props ?? []).flatMap((prop) => (prop.name === 'on' && prop.arg && prop.exp ? [[prop.arg.content, prop.exp.content] as const] : [])));

/** Whether the page opens `node`: `v-model:open`, `v-model:action`. */
const opened = (node: TemplateNode): boolean => (node.props ?? []).some((prop) => prop.name === 'model' || (prop.name === 'bind' && prop.arg?.content === 'open'));

/** Follows the question of the dialog of its own that `node` paints, if the page opens it. */
function followDialog(code: Code, node: TemplateNode, scan: Scan): void {
  const dialog = code.components.get(node.tag ?? '');
  const source = dialog && opened(node) ? scan.readFile(dialog) : undefined;
  // A window with a form is not an action of the row: its own closing is what answers.
  if (!dialog || !source || !/<ConfirmDialog\b/.test(source) || /<FormModal\b/.test(source)) return;
  const root = templateRoot(source, dialog);
  const own = codeOf(dialog, scan.readFile);
  if (!root || !own) return;
  for (const each of elements(root)) {
    const confirm = listenersOf(each).get('confirm');
    if (confirm) followListener(own, confirm, { ...scan, heard: { code, by: listenersOf(node) } });
  }
}

/** Each action of the rows of the lists at `path` that changes something and does not say so, as `<file>#<operation>`. */
export function silentRowActions(path: string, readFile: Reader): string[] {
  const source = readFile(path);
  const root = source?.includes('@action') ? templateRoot(source, path) : undefined;
  const code = root && codeOf(path, readFile);
  if (!root || !code) return [];
  const scan: Scan = { readFile, found: new Set() };
  for (const node of elements(root)) {
    const listeners = listenersOf(node);
    for (const event of ['action', 'confirm']) {
      const listener = listeners.get(event);
      if (listener) followListener(code, listener, scan);
    }
    followDialog(code, node, scan);
  }
  return [...scan.found].map((what) => `${path}#${what}`);
}
