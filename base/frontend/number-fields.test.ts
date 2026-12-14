// No field of the Hub is a number field: on an Android device in English, a number field drops the comma a person
// types in Spanish, so «5,2» is saved as 52 and «1,5» as 15 without a word (a tax rule at 52 %, a question that waits
// 25 hours instead of 1.5). A figure is typed in a text field with the right keyboard: `DecimalInput` of
// `@erplora/ui/components` (with `whole` for a whole number), `MoneyInput` for an amount or `SettingsNumberField` on a
// settings page; the form sends it with `serverDecimal` or `serverWhole`, and the server says under the field what it
// cannot read. This guard reads every template of the Hub's frontends and of the shared `ui`, also a type that comes
// through a binding, and every reading of a typed figure that turns what is no whole number into nothing or 0.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, hubFrontends, linesWhere, scriptBlocks } from './__tests__/frontend-sources';
import { elements, propOf, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const TYPE_IT_IN_A_TEXT_FIELD =
  'type the figure in DecimalInput of @erplora/ui/components (`whole` for a whole number), MoneyInput or SettingsNumberField, never in a number field';
const READ_IT_WITH_SERVER_WHOLE =
  'read a typed whole number with serverWhole of @erplora/ui/components: what is no whole number goes as typed and the server says so under the field, never as nothing or 0';

const FIELDS = new Set(['ion-input', 'ioninput', 'input']);

/** A written value, or a bound string literal (`:type="'number'"`), without its quotes. */
const literal = (value: string | undefined): string | undefined => value?.trim().replace(/^(['"`])(.*)\1$/, '$2');

/** Whether the script of `text` holds 'number' as a value a binding could hand a field (`? 'number' : 'text'`), not
 *  as what something is compared with (`field_type === 'number'`, `typeof x === 'number'`). */
function holdsNumberValue(text: string, name: string): boolean {
  const compared = (node: ts.Node): boolean =>
    ts.isBinaryExpression(node.parent) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(node.parent.operatorToken.kind);
  return linesWhere(text, name, (node) => ts.isStringLiteral(node) && node.text === 'number' && !compared(node) && !ts.isCaseClause(node.parent)).length > 0;
}

/** The lines of the template of `text` (the file `name`) with a number field, whatever its keyboard or its step: its
 *  type written, or bound to something that can be 'number'. */
export function numberFields(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || !/number/.test(text)) return [];
  const root = templateRoot(text, name);
  if (!root) return [];
  const bound = holdsNumberValue(text, name);
  return [...elements(root)]
    .filter((node) => FIELDS.has((node.tag ?? '').toLowerCase()))
    .filter((node) => {
      const type = literal(propOf(node, 'type'));
      if (type === undefined || /^[a-z]+$/.test(type)) return type === 'number';
      return bound || holdsNumberValue(type, 'binding.ts');
    })
    .map((node) => node.loc.start.line);
}

/** `node` is a whole-number test of what was typed: `/^\d+$/.test(…)` (or `/^-?\d+$/`). */
function wholeTest(node: ts.Node): boolean {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'test') return false;
  const pattern = bare(node.expression.expression);
  return ts.isRegularExpressionLiteral(pattern) && /^\/\^(-\?)?\\d\+\$\/[a-z]*$/.test(pattern.text);
}

/** Something a reading turns a typed figure into when it is no whole number: nothing, or a number of its own. */
function nothing(node: ts.Expression): boolean {
  const value = bare(node);
  return value.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(value) && value.text === 'undefined') || ts.isNumericLiteral(value);
}

function testsWhole(node: ts.Node): boolean {
  let found = false;
  const visit = (child: ts.Node): void => {
    if (wholeTest(child)) found = true;
    else ts.forEachChild(child, visit);
  };
  visit(node);
  return found;
}

/** `node` reads a typed figure and drops what is no whole number: `/^\d+$/.test(x) ? Number(x) : null`,
 *  `Number(x) || 0`, or `parseInt(x)`. */
function silentReading(node: ts.Node): boolean {
  if (ts.isConditionalExpression(node)) {
    const condition = bare(node.condition);
    const negated = ts.isPrefixUnaryExpression(condition) && condition.operator === ts.SyntaxKind.ExclamationToken;
    return testsWhole(condition) && nothing(negated ? node.whenTrue : node.whenFalse);
  }
  if (ts.isBinaryExpression(node) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) {
    const left = bare(node.left);
    return ts.isCallExpression(left) && ts.isIdentifier(left.expression) && left.expression.text === 'Number' && nothing(node.right);
  }
  if (ts.isCallExpression(node)) {
    const callee = node.expression;
    return (ts.isIdentifier(callee) && callee.text === 'parseInt') || (ts.isPropertyAccessExpression(callee) && callee.name.text === 'parseInt');
  }
  return false;
}

/** The lines of a component `text` (the file `name`, a `.vue`: where a field is typed and read) that read a typed
 *  figure and drop what is no whole number. A library's own figures (a width measured, a job's copies) are not typed. */
export function silentWholeReadings(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || !/\\d\+\$|Number\(|parseInt/.test(text) || !scriptBlocks(text, name).length) return [];
  return linesWhere(text, name, silentReading);
}

describe('guardrail: a figure is never typed in a number field (base-number-fields)', () => {
  it('counts every number field, whatever its keyboard or its step, and no other field', () => {
    const planted = [
      '<template>',
      '  <ion-input type="number" inputmode="decimal" />',
      '  <ion-input type="number" inputmode="numeric" min="1" />',
      '  <IonInput type="number" step="1" />',
      '  <input type="number">',
      '  <ion-input :type="\'number\'" />',
      '  <ion-input type="number" />',
      '  <ion-input type="text" inputmode="numeric" />',
      '  <MoneyInput testid="price" />',
      '  <DecimalInput whole testid="minutes" />',
      '  <ion-input type="tel" />',
      '</template>',
    ].join('\n');
    expect(numberFields(planted, 'Planted.vue')).toEqual([2, 3, 4, 5, 6, 7]);
    expect(numberFields(planted, 'planted.ts')).toEqual([]);
  });

  it('counts a field whose type is bound to something that can be \'number\', and not one whose binding cannot', () => {
    const bound = (script: string) =>
      numberFields(['<script setup lang="ts">', script, '</script>', '<template>', '  <ion-input :type="kind(field)" />', '</template>'].join('\n'), 'Bound.vue');
    expect(bound("const kind = (f: F) => (f.field_type === 'number' ? 'number' : 'text');")).toEqual([5]);
    expect(bound("const kind = (f: F) => (f.field_type === 'number' ? 'tel' : 'text');")).toEqual([]);
    expect(bound("const kind = (f: F) => (typeof f.size === 'number' ? 'url' : 'text');")).toEqual([]);
    const inline = (type: string) => numberFields(['<template>', `  <ion-input :type="${type}" />`, '</template>'].join('\n'), 'Inline.vue');
    expect(inline("field.field_type === 'number' ? 'number' : 'text'")).toEqual([2]);
    expect(inline("field.field_type === 'number' ? 'tel' : 'text'")).toEqual([]);
  });

  it('counts every reading that turns what is no whole number into nothing or 0, and none that sends it as typed', () => {
    const planted = [
      '<script setup lang="ts">',
      "const a = (v: string) => (/^\\d+$/.test(v.trim()) ? Number(v.trim()) : null);",
      "const b = (v: string | undefined) => (v && /^\\d+$/.test(v) ? Number(v) : undefined);",
      "const c = (v: string) => (v.trim() === '' ? 0 : /^\\d+$/.test(v.trim()) ? Number(v.trim()) : 0);",
      'const d = (v: string) => Number(v) || 0;',
      'const e = (v: string) => Number.parseInt(v, 10);',
      "const f = (v: string) => (/^\\d+$/.test(v) ? Number(v) : (v as unknown as number));",
      'const g = (v: string) => serverWhole(v) ?? 0;',
      "const h = (v: string) => (/^[A-Z]+$/.test(v) ? v : null);",
      '</script>',
    ].join('\n');
    expect(silentWholeReadings(planted, 'Planted.vue')).toEqual([2, 3, 4, 5, 6]);
    expect(silentWholeReadings("const e = (v: string) => (/^\\d+$/.test(v) ? Number.parseInt(v, 10) : 0);", 'digits.ts')).toEqual([]);
  });

  it('no Hub frontend, nor the shared ui, types a figure in a number field', async () => {
    expect(await findingsByApp(hubFrontends({ ui: true }), numberFields), TYPE_IT_IN_A_TEXT_FIELD).toEqual({});
  }, NO_CLOCK);

  it('no Hub frontend, nor the shared ui, drops a typed figure that is no whole number', async () => {
    expect(await findingsByApp(hubFrontends({ ui: true }), silentWholeReadings), READ_IT_WITH_SERVER_WHOLE).toEqual({});
  }, NO_CLOCK);
});
