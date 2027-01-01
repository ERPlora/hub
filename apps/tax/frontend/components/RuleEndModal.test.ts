// TAX-F07 (change a rate from a date), steps 1–2: «Set end date» on a rule's row opens this
// dialog — what it means, the last day the rule applies (its current end, if any, to begin with) and
// «Save end date». It sends `tax.rule.end` for that rule; a refusal (an end before the start, an
// overlap) stays in the dialog under the date, with the server's words.
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens } from '../../../../base/frontend/__tests__/operation-forms';
import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import type { RuleOut } from '../operations/rules';
import { ruleRow } from '../__tests__/rules';
import { click, mountTax, settle } from '../__tests__/mount-tax';
import RuleEndModal from './RuleEndModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; readonly?: boolean; required?: boolean; fill?: string; errorText?: string; disabled?: boolean };

const RULE: RuleOut = ruleRow();

async function setup(rule: RuleOut = RULE, locale: 'en' | 'es' = 'en') {
  const m = await mountTax(RuleEndModal, { props: { open: false, rule }, locale, path: '/tax/rules' });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const date = () => m.inDoc('tax-rule-end-valid_to') as Control;
  const save = () => m.inDoc('tax-rule-end-submit') as Control;
  return { ...m, date, save };
}

describe('RuleEndModal (TAX-F07)', () => {
  it('explains the change of rate and asks for the last day, empty for an open-ended rule', async () => {
    const s = await setup();
    expect(s.inDoc('tax-rule-end')?.getAttribute('aria-label')).toBe('End this tax rule');
    expect(s.inDoc('tax-rule-end-message')?.textContent).toContain('end it the day before the new rate starts');
    // The app's own calendar, never the device's; the day is needed, so it has no Clear.
    expect([s.date().readonly, s.date().required, s.date().label, s.date().value, s.date().fill, s.date().getAttribute('mode')]).toEqual([
      true,
      true,
      'Last day it applies',
      '',
      'outline',
      'md',
    ]);
    expect(s.save().textContent?.trim()).toBe('Save end date');
    expect(await markedOnPress(s.save())).toEqual(['valid_to']);
  });

  it('starts from the end the rule already has', async () => {
    const s = await setup({ ...RULE, valid_to: '2026-12-31' });
    expect([picked(s.date()), s.date().value]).toEqual(['2026-12-31', '12/31/2026']);
  });

  it('sends tax.rule.end for that rule with the day, then closes', async () => {
    const s = await setup();
    s.answer(200, { ...RULE, valid_to: '2026-12-31' });
    await pick(s.date(), '2026-12-31');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/tax/rules/end', query: {}, body: { id: 'r1', valid_to: '2026-12-31' } }]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an end before the start (409) is said under the date and the dialog stays open', async () => {
    const s = await setup();
    const message = 'That rule cannot end before the day it starts.';
    s.answer(409, { error: { code: 'tax.rule_end_invalid', message, fields: { valid_to: message } } });
    await pick(s.date(), '2000-01-01');
    await click(s.save());
    expect(s.date().errorText).toBe(message);
    expect(s.date().classList.contains('ion-invalid')).toBe(true);
    expect(s.inDoc('tax-rule-end-error')).toBeNull();
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('speaks Spanish', async () => {
    const s = await setup(RULE, 'es');
    expect(s.inDoc('tax-rule-end')?.getAttribute('aria-label')).toBe('Fecha de fin de la regla');
    expect(s.date().label).toBe('Último día en que se aplica');
    expect(s.save().textContent?.trim()).toBe('Guardar fecha de fin');
  });
});

describe('RuleEndModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup({ ...RULE, valid_to: '2026-12-31' });
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('tax-rule-end'),
      change: () => pick(s.date(), '2027-01-31'),
      restore: () => pick(s.date(), '2026-12-31'),
    });
  });
});

describe('RuleEndModal: what it requires is what the server requires', () => {
  afterEach(() => formsOfTheScreens());

  it('asks for the last day as long as the server requires it', async () => {
    formsOfTheScreens({
      'tax.rule.end': (form) => ({ ...form, fields: form.fields.map((field) => (field.name === 'valid_to' ? { ...field, required: false } : field)) }),
    });
    const s = await setup();
    expect(s.date().required).toBe(false);
    expect(await markedOnPress(s.save())).toEqual([]);
  });
});
