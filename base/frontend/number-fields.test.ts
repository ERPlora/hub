// No field of the Hub is a number field: on an Android device in English, a number field drops the comma a person
// types in Spanish, so «5,2» is saved as 52 and «1,5» as 15 without a word (a tax rule at 52 %, a question that waits
// 25 hours instead of 1.5). A figure is typed in a text field with the right keyboard: `DecimalInput` of
// `@erplora/ui/components` (with `whole` for a whole number), `MoneyInput` for an amount or `SettingsNumberField` on a
// settings page; the form sends it with `serverDecimal` or `serverWhole`, and the server says under the field what it
// cannot read. This guard reads every template of the Hub's frontends and of the shared `ui`.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { elements, propOf, templateRoot } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

const TYPE_IT_IN_A_TEXT_FIELD =
  'type the figure in DecimalInput of @erplora/ui/components (`whole` for a whole number), MoneyInput or SettingsNumberField, never in a number field';

/** The forms still written with number fields, which the next change of this kind moves to `DecimalInput`. The list
 *  only shrinks: a form that no longer has one leaves it. */
const STILL_TO_MOVE = new Set<string>([
  'apps/appointment/frontend/components/DurationPicker.vue',
  'apps/appointment/frontend/components/SeriesFormModal.vue',
  'apps/cash_register/frontend/components/CountModal.vue',
  'apps/combo/frontend/components/CourseForm.vue',
  'apps/combo/frontend/components/MenuFormModal.vue',
  'apps/customer/frontend/components/FieldFormModal.vue',
  'apps/customer/frontend/components/GroupFormModal.vue',
  'apps/email_inbox/frontend/components/ServerFields.vue',
  'apps/modifier/frontend/components/GroupFormModal.vue',
  'apps/modifier/frontend/components/OptionFormModal.vue',
  'apps/pricing/frontend/components/RuleFormModal.vue',
  'apps/printing/frontend/components/PrinterAdvanced.vue',
  'apps/printing/frontend/components/PrinterModal.vue',
  'apps/reservation/frontend/components/PartyField.vue',
  'apps/reservation/frontend/components/ReservationFormModal.vue',
  'apps/reservation/frontend/components/SlotFormModal.vue',
  'apps/sale/frontend/components/backoffice/PositionField.vue',
  'apps/sale/frontend/components/sales/RefundLines.vue',
  'apps/service/frontend/components/CategoryFormModal.vue',
  'apps/service/frontend/components/GrantAdjustModal.vue',
  'apps/service/frontend/components/PackageFormModal.vue',
  'apps/service/frontend/components/ServiceFormModal.vue',
  'apps/service/frontend/components/ServiceProfessionals.vue',
  'apps/staff/frontend/components/RoleFormModal.vue',
  'apps/table/frontend/components/TableFormModal.vue',
  'apps/table/frontend/components/ZoneFormModal.vue',
]);

const FIELDS = new Set(['ion-input', 'ioninput', 'input']);

/** A written value, or a bound string literal (`:type="'number'"`), without its quotes. */
const literal = (value: string | undefined): string | undefined => value?.trim().replace(/^(['"`])(.*)\1$/, '$2');

/** The lines of the template of `text` (the file `name`) with a number field, whatever its keyboard or its step. */
export function numberFields(text: string, name: string): number[] {
  if (!name.endsWith('.vue') || !/type=["']?number|'number'/.test(text)) return [];
  const root = templateRoot(text, name);
  if (!root) return [];
  return [...elements(root)]
    .filter((node) => FIELDS.has((node.tag ?? '').toLowerCase()) && literal(propOf(node, 'type')) === 'number')
    .map((node) => node.loc.start.line);
}

const fileOf = (finding: string): string => finding.slice(0, finding.lastIndexOf(':'));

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

  it('no Hub frontend, nor the shared ui, types a figure in a number field', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: true }), numberFields)).flat();
    expect(found.filter((finding) => !STILL_TO_MOVE.has(fileOf(finding))), TYPE_IT_IN_A_TEXT_FIELD).toEqual([]);
    const moved = [...STILL_TO_MOVE].filter((file) => !found.some((finding) => fileOf(finding) === file));
    expect(moved, 'a form without number fields leaves STILL_TO_MOVE').toEqual([]);
  }, NO_CLOCK);
});
