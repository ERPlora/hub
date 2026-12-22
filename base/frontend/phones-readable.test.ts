// A phone is read the same way in every screen of the Hub: with its calling code apart and its digits in groups
// («+34 600 111 222»), as the platform's `formatPhone` (`base/frontend/lib/phone-display.ts`) writes it, never as it is
// stored («+34600111222»). Every screen of base and of the apps is read for the ways a stored phone reaches a person: a
// template that paints it, in its text or in a tooltip or label; a table column or a fact keyed on a phone that does not
// format it; a phone among the texts a list joins; and a phone handed to a message. What a person types in a field is
// not judged: a field holds what will be saved.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, hubFrontends, linesWhere } from './__tests__/frontend-sources';
import { DIRECTIVE, INTERPOLATION, type TemplateNode, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const WRITE_IT_GROUPED = 'write the phone with formatPhone of base/frontend/lib/phone-display.ts';

/** What holds a phone: `phone`, `customer_phone`, `phone_number`, `guestPhone`, and the `contact_point` of a consent
 *  (a phone for WhatsApp and SMS, an email otherwise, which `formatPhone` leaves as it is). */
const PHONE = /^(?:\w+_)?phone(?:_number)?$|^[a-z]\w*Phone$|^contact_point$/;
/** A window's refusals by field (`fieldErrors.phone`): the words of a refusal, not a phone. */
const REFUSALS = /errors$/i;
/** The bound props a person reads. */
const READ_PROPS = new Set(['title', 'aria-label', 'label', 'heading', 'subtitle', 'message', 'text', 'description']);
const TRANSLATE = /^\$?t$/;

const nameOf = (node: ts.Node | undefined): string =>
  node && (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) ? node.text : '';

/** Whether what a person reads of `expression` is a phone as stored. */
function paintsStored(expression: ts.Expression): boolean {
  const node = bare(expression);
  if (ts.isIdentifier(node)) return PHONE.test(node.text);
  if (ts.isNonNullExpression(node)) return paintsStored(node.expression);
  if (ts.isPropertyAccessExpression(node)) {
    return PHONE.test(node.name.text) && !REFUSALS.test(node.expression.getText());
  }
  if (ts.isConditionalExpression(node)) return paintsStored(node.whenTrue) || paintsStored(node.whenFalse);
  if (ts.isTemplateExpression(node)) return node.templateSpans.some((span) => paintsStored(span.expression));
  if (ts.isArrayLiteralExpression(node)) return node.elements.some(paintsStored);
  if (ts.isBinaryExpression(node)) return binaryPaintsStored(node);
  return ts.isCallExpression(node) && callPaintsStored(node);
}

function binaryPaintsStored(node: ts.BinaryExpression): boolean {
  const { BarBarToken, QuestionQuestionToken, PlusToken, AmpersandAmpersandToken } = ts.SyntaxKind;
  if (node.operatorToken.kind === AmpersandAmpersandToken) return paintsStored(node.right);
  const eitherSide = [BarBarToken, QuestionQuestionToken, PlusToken].some((kind) => kind === node.operatorToken.kind);
  return eitherSide && (paintsStored(node.left) || paintsStored(node.right));
}

function callPaintsStored(call: ts.CallExpression): boolean {
  const { expression } = call;
  if (nameOf(expression) === 'formatPhone') return false;
  if (TRANSLATE.test(nameOf(expression))) return messageTakesStored(call);
  if (ts.isPropertyAccessExpression(expression) && paintsStored(expression.expression)) return true;
  return call.arguments.some(paintsStored);
}

/** `t('…', { phone: row.phone })`: a message that says a phone as stored. */
function messageTakesStored(node: ts.Node): boolean {
  if (!ts.isCallExpression(node) || !TRANSLATE.test(nameOf(node.expression))) return false;
  const given = node.arguments[1];
  if (!given || !ts.isObjectLiteralExpression(given)) return false;
  return given.properties.some((property) => {
    if (ts.isShorthandPropertyAssignment(property)) return PHONE.test(property.name.text);
    return ts.isPropertyAssignment(property) && paintsStored(property.initializer);
  });
}

/** `{ key: 'phone', label: … }`, a column or a fact that neither formats the phone nor leaves it to a cell of its own;
 *  a filter (it says its `type`) asks for a phone and paints none. */
function columnPaintsStored(node: ts.Node): boolean {
  if (!ts.isObjectLiteralExpression(node)) return false;
  const given = new Map(node.properties.map((property) => [nameOf(property.name), property]));
  const key = given.get('key');
  if (!key || !ts.isPropertyAssignment(key) || !PHONE.test(nameOf(key.initializer))) return false;
  if (!given.has('label') || given.has('type') || given.has('cell')) return false;
  return !node.getText().includes('formatPhone(');
}

const listHoldsStored = (node: ts.Node): boolean => ts.isArrayLiteralExpression(node) && paintsStored(node);

/** The lines of the code of `text` (the file `name`) that give a person a phone as stored. */
function storedInCode(text: string, name: string): number[] {
  return linesWhere(text, name, (node) => messageTakesStored(node) || columnPaintsStored(node) || listHoldsStored(node));
}

function readsStored(source: string | undefined): boolean {
  if (!source) return false;
  const [statement] = ts.createSourceFile('expression.ts', `(${source})`, ts.ScriptTarget.Latest, true).statements;
  return !!statement && ts.isExpressionStatement(statement) && paintsStored(statement.expression);
}

/** The lines of the template of `text` (the file `name`) that paint a phone as stored. */
function storedInTemplate(text: string, name: string): number[] {
  const lines: number[] = [];
  const visit = (node: TemplateNode): void => {
    const painted = node.type === INTERPOLATION && readsStored((node.content as unknown as { content: string }).content);
    const said = (node.props ?? []).some(
      (prop) => prop.type === DIRECTIVE && prop.name === 'bind' && READ_PROPS.has(prop.arg?.content ?? '') && readsStored(prop.exp?.content),
    );
    if (painted || said) lines.push(node.loc.start.line);
    for (const child of node.children ?? []) visit(child);
  };
  const root = name.endsWith('.vue') ? templateRoot(text, name) : undefined;
  if (root) visit(root);
  return lines;
}

const storedPhones = (text: string, name: string): number[] => [...storedInTemplate(text, name), ...storedInCode(text, name)];

describe('a phone is read with its digits grouped in every screen of the Hub', () => {
  it('no screen of base nor of the apps paints a phone as stored', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), storedPhones), WRITE_IT_GROUPED).toEqual({});
  }, NO_CLOCK);
});

describe('what the guardrail catches', () => {
  const template = (inner: string) => storedPhones(`<template>\n${inner}\n</template>`, 'Screen.vue');
  const code = (text: string) => storedPhones(text, 'screen.ts');

  it('a template that paints the phone as stored, in its text or in a tooltip', () => {
    expect(template('<small v-if="row.customer_phone">{{ row.customer_phone }}</small>')).toEqual([2]);
    expect(template('<b :title="row.phone">{{ row.name }}</b>')).toEqual([2]);
    expect(template('<p>{{ row.phone || row.email }}</p>')).toEqual([2]);
  });

  it('a column or a fact keyed on a phone that does not format it', () => {
    expect(code("const c = { key: 'phone', label: t('x'), priority: 6 };")).toEqual([1]);
    expect(code("const c = { key: 'phone', label: t('x'), format: dash, filter: { type: 'text' } };")).toEqual([1]);
  });

  it('a phone among the texts a list joins, or handed to a message', () => {
    expect(code("const who = [row.customer_name, row.customer_phone].join(' · ');")).toEqual([1]);
    expect(code("const field = [t('phone'), dash(r.phone)];")).toEqual([1]);
    expect(code("t('erase', { phone });")).toEqual([1]);
    expect(code("t('connected', { number: label(out.phone_number, out.display_name) });")).toEqual([1]);
  });

  it('the address a consent was given for, which for WhatsApp and SMS is a phone', () => {
    expect(template('<span>{{ when(row.occurred_at, row.contact_point) }}</span>')).toEqual([2]);
    expect(template('<span>{{ when(row.occurred_at, formatPhone(row.contact_point)) }}</span>')).toEqual([]);
  });

  it('not a phone written with its digits grouped', () => {
    expect(template('<p v-if="row.phone">{{ row.phone ? formatPhone(row.phone) : row.email }}</p>')).toEqual([]);
    expect(code("const c = { key: 'phone', label: t('x'), format: (value) => formatPhone(value) };")).toEqual([]);
    expect(code("const who = [row.customer_name, formatPhone(row.customer_phone)];")).toEqual([]);
    expect(code("t('erase', { phone: formatPhone(phone) });")).toEqual([]);
  });

  it('not a field a person types in, its refusal, a filter nor a column with a cell of its own', () => {
    expect(template('<ion-input :value="form.phone" :label="$t(\'x.phone\')" :error-text="fieldErrors.phone" />')).toEqual([]);
    expect(template('<p>{{ fieldErrors.phone }}</p>')).toEqual([]);
    expect(code("const f = { type: 'text', key: 'phone', label: t('x') };")).toEqual([]);
    expect(code("const c = { key: 'phone', label: t('x'), cell: 'phone' };")).toEqual([]);
  });
});
