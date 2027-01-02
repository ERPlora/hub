// A condition on a datum of yes or no that a look-up or an action leaves (WORKBOOK FLOW-F11, F25): its value is Yes or
// No, chosen, for every one the catalog says is of that kind.
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountFlow } from '../__tests__/mount-flow';
import type { CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import type { Step } from '../lib/document';
import ConditionRows from './ConditionRows.vue';

// hub#5188: «Active equal to» on the customer a look-up found was a box to type in, and the «Sí» typed never held.
describe('a datum of yes or no a look-up or an action leaves', () => {
  const steps = [
    { id: 's1', kind: 'query', operation: 'customer.customer.list', params: {}, result: 'first' },
    { id: 's2', kind: 'command', operation: 'schedule.day.copy', params: {} },
  ] as Step[];
  // «Oui»: a language the screen has no word of; the server says how a yes and a no are written.
  const catalog = {
    off_apps: [],
    yes_no_words: { true: true, false: false, yes: true, no: false, sí: true, si: true, oui: true },
    events: [],
    actions: [
      { name: 'customer.customer.list', outputs: ['name', 'is_active', 'card.opt_in', 'found', 'count'], yes_no: ['is_active', 'card.opt_in', 'found'] },
      { name: 'schedule.day.copy', outputs: ['skipped'], yes_no: [] },
    ],
  } as unknown as CatalogOut;
  const choices = ['is_active', 'card.opt_in', 'found', 'name'].map((name) => ({ path: `steps.s1.${name}`, group: 's1', example: undefined }));

  async function rows(modelValue: Record<string, Record<string, unknown>>) {
    const m = await mountFlow(ConditionRows, { locale: 'es', props: { modelValue, choices, steps, catalog, testid: 'cond', pick: async () => 'steps.s1.found' } });
    const value = () => m.find('cond-value-0');
    return {
      ...m,
      value,
      chosen: () => (value().element as unknown as { value: unknown }).value,
      offered: () => value().findAll('ion-select-option').map((option) => option.text()),
      move: (path: string) => ionValue(m.find('cond-path-0').element, path),
      compare: (op: string) => ionValue(m.find('cond-op-0').element, op),
      last: () => (m.wrapper.emitted('update:modelValue') ?? []).at(-1)?.[0],
    };
  }

  it.each(['is_active', 'card.opt_in', 'found'])('«%s» is compared with Yes or No, chosen', async (name) => {
    const s = await rows({ 'steps.s1.name': { eq: 'Rosa' } });
    await s.move(`steps.s1.${name}`);
    expect(s.offered()).toEqual(['Sí', 'No']);
    expect(s.last()).toEqual({ [`steps.s1.${name}`]: { eq: true } });
    await ionValue(s.value().element, 'false');
    expect(s.last()).toEqual({ [`steps.s1.${name}`]: { eq: false } });
  });

  it.each([['Sí', 'true'], ['Yes', 'true'], ['Oui', 'true'], ['true', 'true'], ['No', 'false']])('one saved as «%s», typed, opens as its Yes or No', async (saved, chosen) => {
    const s = await rows({ 'steps.s1.is_active': { eq: saved } });
    expect([s.chosen(), s.last()]).toEqual([chosen, undefined]);
  });

  it('«one of» offers both, keeps the one it had and opens what was typed', async () => {
    const s = await rows({ 'steps.s1.is_active': { eq: 'Sí' } });
    await s.compare('in');
    expect(s.last()).toEqual({ 'steps.s1.is_active': { in: [true] } });
    expect([(s.value().element as unknown as { multiple: boolean }).multiple, s.chosen(), s.offered()]).toEqual([true, ['true'], ['Sí', 'No']]);
    expect(s.find('cond-hint-0').exists()).toBe(false);
    await ionValue(s.value().element, ['true', 'false']);
    expect(s.last()).toEqual({ 'steps.s1.is_active': { in: [true, false] } });
    await s.compare('neq');
    expect(s.last()).toEqual({ 'steps.s1.is_active': { neq: true } });
    expect((await rows({ 'steps.s1.is_active': { in: ['Sí', 'No'] } })).chosen()).toEqual(['true', 'false']);
  });

  it('from «present» it starts at Yes', async () => {
    const s = await rows({ 'steps.s1.is_active': { exists: false } });
    await s.compare('eq');
    expect(s.last()).toEqual({ 'steps.s1.is_active': { eq: true } });
  });

  it('compared with another datum it stays a pill, and starts at Yes once it is taken out', async () => {
    const s = await rows({ 'steps.s1.is_active': { eq: 'steps.s1.found' } });
    expect(s.find('cond-pill-0').exists()).toBe(true);
    await click(s.find('cond-unpill-0').element);
    expect(s.last()).toEqual({ 'steps.s1.is_active': { eq: true } });
  });

  it('a datum of an event not seen here yet, compared with a yes or a no, is chosen too, also with «one of»', async () => {
    const s = await rows({ 'input.by_customer': { in: [true] } });
    expect([s.offered(), s.chosen()]).toEqual([['Sí', 'No'], ['true']]);
  });

  it('a text is still typed, also one that says «Sí», and so is what an action leaves as «skipped» that is no yes or no', async () => {
    const text = await rows({ 'steps.s1.name': { eq: 'Sí' } });
    expect([text.value().element.tagName, text.chosen()]).toEqual(['ION-INPUT', 'Sí']);
    expect((await rows({ 'steps.s2.skipped': { eq: 3 } })).value().element.tagName).toBe('ION-INPUT');
  });
});
