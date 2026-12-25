// A datum an action or a read asks for, painted by what it takes (WORKBOOK FLOW-F11): a day, a time or both are chosen
// with the date and time fields of every other form, never typed as the action keeps them.
import { DateField, DateTimeField, TimeField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, mountFlow, TASK_CATALOG, TASK_STEPS } from '../__tests__/mount-flow';
import type { FieldOut } from '../operations/catalog';
import { instantOf } from '../lib/moments';
import ParamBox from './ParamBox.vue';

const field = (given: Partial<FieldOut>): FieldOut => ({ name: 'due_date', type: 'date', required: false, description: '', choices: [], ...given });

async function setup(given: Partial<FieldOut>, modelValue: unknown) {
  const m = await mountFlow(ParamBox, {
    locale: 'es',
    props: { modelValue, field: field(given), operation: 'task.task.create', label: 'Vence', testid: 'pb', steps: TASK_STEPS, catalog: TASK_CATALOG, pick: async () => 'steps.s1.number' },
  });
  return { ...m, emitted: () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value) };
}

describe('ParamBox: a day, a time or both (hub#4445)', () => {
  it.each([
    ['date', DateField, '2027-01-15', '2027-01-15'],
    ['time', TimeField, '09:30:00', '09:30'],
    ['date-time', DateTimeField, instantOf('2027-01-15T09:30'), '2027-01-15T09:30'],
  ] as const)('a %s is chosen, and one already kept shows in its field', async (type, component, kept, shown) => {
    const s = await setup({ type }, kept);
    const chosen = s.wrapper.findComponent(component as typeof DateField);
    expect(chosen.props()).toMatchObject({ modelValue: shown, label: 'Vence' });
    expect(s.find('pb-text-0').exists()).toBe(false);
  });

  it('what is chosen goes as the action takes it: a day and time as an instant', async () => {
    const day = await setup({ type: 'date' }, '');
    day.wrapper.findComponent(DateField).vm.$emit('update:modelValue', '2027-01-15');
    expect(day.emitted()).toEqual(['2027-01-15']);
    const both = await setup({ type: 'date-time' }, '');
    both.wrapper.findComponent(DateTimeField).vm.$emit('update:modelValue', '2027-01-15T09:30');
    expect(both.emitted()).toEqual([new Date(2027, 0, 15, 9, 30).toISOString()]);
  });

  it('a datum of the automation is inserted in its place, and shows by its words', async () => {
    const s = await setup({ type: 'date' }, '2027-01-15');
    await click(s.find('pb-insert').element);
    expect(s.emitted()).toEqual(['steps.s1.number']);
    const inserted = await setup({ type: 'date' }, 'steps.s1.number');
    expect(inserted.wrapper.findComponent(DateField).exists()).toBe(false);
    expect(inserted.find('pb-pill-1').text()).toBe('1. Crear una tarea › Número');
  });

  it('one typed before there was a field keeps its text, to be corrected', async () => {
    const s = await setup({ type: 'date' }, '15/01/2027');
    expect(s.wrapper.findComponent(DateField).exists()).toBe(false);
    expect((s.find('pb-text-0').element as HTMLTextAreaElement).value).toBe('15/01/2027');
  });
});
