// A figure with decimals is typed in a text field with the decimal keyboard, never in a number field: on an Android
// device in English, a number field drops the comma a person types in Spanish, and «5,2» is saved as 52 without a word
// (hub#3474: a tax rule at 52 % instead of 5.2 %). Such a figure goes in `DecimalInput` of `@erplora/ui/components`
// (an amount, in `MoneyInput`). This guard looks, in every Hub frontend, for a field written as a number field that
// takes decimals: its keyboard is the decimal one, or its step is not a whole number.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { elements, propOf, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const TYPE_IT_IN_A_DECIMAL_FIELD =
  'type a figure with decimals in DecimalInput of @erplora/ui/components (a text field with the decimal keyboard), never in a number field';

const FIELDS = new Set(['ion-input', 'ioninput', 'input']);

/** A written value, or a bound string literal (`:type="'number'"`), without its quotes. */
const literal = (value: string | undefined): string | undefined => value?.trim().replace(/^(['"`])(.*)\1$/, '$2');

/** Whether a step lets a field take decimals: `any`, or a step below one or with a fraction. */
function decimalStep(step: string | undefined): boolean {
  if (step === undefined) return false;
  return step === 'any' || !/^\d+$/.test(step);
}

/** The lines of the template of `text` (the file `name`) with a number field that takes decimals. */
export function decimalNumberFields(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || !/type=["']?number|'number'/.test(text)) return [];
  const root = templateRoot(text, name);
  if (!root) return [];
  return [...elements(root)]
    .filter((node) => FIELDS.has((node.tag ?? '').toLowerCase()) && literal(propOf(node, 'type')) === 'number')
    .filter((node) => literal(propOf(node, 'inputmode')) === 'decimal' || decimalStep(literal(propOf(node, 'step'))))
    .map((node) => node.loc.start.line);
}

describe('guardrail: a figure with decimals is never typed in a number field (base-decimal-fields)', () => {
  it('counts every number field that takes decimals, and no other field', () => {
    const planted = [
      '<template>',
      '  <ion-input type="number" inputmode="decimal" />',
      '  <ion-input type="number" step="0.01" />',
      '  <IonInput type="number" step="any" />',
      '  <input type="number" inputmode="decimal">',
      '  <ion-input :type="\'number\'" :step="\'0.5\'" />',
      '  <ion-input type="number" inputmode="numeric" />',
      '  <ion-input type="number" step="1" min="0" />',
      '  <ion-input type="text" inputmode="decimal" />',
      '  <MoneyInput testid="price" />',
      '  <DecimalInput testid="rate" />',
      '  <ion-input type="number" />',
      '</template>',
    ].join('\n');
    expect(decimalNumberFields(planted, 'Planted.vue')).toEqual([2, 3, 4, 5, 6]);
    expect(decimalNumberFields(planted, 'planted.ts')).toEqual([]);
  });

  it('no Hub frontend types a figure with decimals in a number field', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), decimalNumberFields), TYPE_IT_IN_A_DECIMAL_FIELD).toEqual({});
  }, NO_CLOCK);
});
