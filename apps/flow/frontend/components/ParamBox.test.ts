// A datum an action or a read asks for, painted by what it takes (WORKBOOK FLOW-F11): a day, a time or both are chosen
// with the date and time fields of every other form, never typed as the action keeps them.
import { DateField, DateTimeField, TimeField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, mountFlow, TASK_CATALOG, TASK_STEPS } from '../__tests__/mount-flow';
import type { FieldOut } from '../../../../frontend/generated/operation-types/flow';
import { instantOf } from '../lib/moments';
import ParamBox from './ParamBox.vue';
import { fieldOf } from '../__tests__/catalog';

const field = (given: Partial<FieldOut>): FieldOut => fieldOf({ name: 'due_date', type: 'date', ...given });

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

describe('ParamBox: a text (hub#5443)', () => {
  async function typed(type: FieldOut['type'], text: string) {
    const s = await setup({ name: 'title', type }, '');
    (s.find('pb-text-0').element as HTMLTextAreaElement).value = text;
    await s.find('pb-text-0').trigger('input');
    return s.emitted().at(-1);
  }

  it('keeps what is typed as it is written, figures and «true» too, for its action takes text', async () => {
    expect(await typed('string', '2026')).toBe('2026');
    expect(await typed('string', '600000123')).toBe('600000123');
    expect(await typed('string', 'true')).toBe('true');
  });

  it('a number is still read as one', async () => {
    expect(await typed('integer', '2026')).toBe(2026);
  });
});

describe('ParamBox: a list (hub#4475)', () => {
  const TAGS = { name: 'tags', type: 'array', item: { type: 'string', choices: [] } } as const;
  const SERVICES = { name: 'services', type: 'array', required: true, item: { type: 'object', choices: [], words: 'service', by_id: 'service_id' } } as const;
  const list = (given: object, value: unknown) => setup(given as Partial<FieldOut>, value);
  async function type(s: Awaited<ReturnType<typeof setup>>, id: string, text: string) {
    (s.find(id).element as HTMLTextAreaElement).value = text;
    await s.find(id).trigger('input');
    const value = s.emitted().at(-1);
    await s.wrapper.setProps({ modelValue: value as never });
    return value;
  }

  it('each whole number of a list reads «1.000» as a thousand, as one alone does (hub#4284)', async () => {
    const s = await list({ name: 'boxes', type: 'array', item: { type: 'integer', choices: [] } }, '');
    expect(await type(s, 'pb-0-text-0', '1.000')).toEqual([1000]);
  });

  it('is filled with its values one by one, and goes as a list', async () => {
    const s = await list(TAGS, []);
    expect(await type(s, 'pb-0-text-0', 'urgente')).toEqual(['urgente']);
    await click(s.find('pb-add').element);
    expect(await type(s, 'pb-1-text-0', 'fiscal')).toEqual(['urgente', 'fiscal']);
    await click(s.find('pb-remove-0').element);
    expect(s.emitted().at(-1)).toEqual(['fiscal']);
  });

  it('a value emptied is not sent with the others', async () => {
    const s = await list(TAGS, ['urgente', 'fiscal']);
    expect(await type(s, 'pb-0-text-0', '')).toEqual(['fiscal']);
  });

  it('a record goes in the datum that takes it by its name, or by its id when a datum that is one is inserted', async () => {
    const s = await list(SERVICES, []);
    expect(await type(s, 'pb-0-text-0', 'Corte')).toEqual([{ service: 'Corte' }]);
    expect((s.find('pb-0-text-0').element as HTMLTextAreaElement).value).toBe('Corte');
    const byId = await list(SERVICES, []);
    await byId.wrapper.setProps({ pick: async () => 'input.service_id' });
    await click(byId.find('pb-0-insert').element);
    expect(byId.emitted()).toEqual([[{ service_id: 'input.service_id' }]]);
  });

  it('one of a closed list is chosen by its words', async () => {
    const s = await list({ name: 'allergens', type: 'array', item: { type: 'choice', choices: ['egg', 'fish'] } }, ['egg']);
    expect(s.find('pb-0-choice').element).toMatchObject({ value: 'egg' });
  });

  it('a text written before it was a list shows as its first value', async () => {
    const s = await list(TAGS, 'fiscal');
    expect((s.find('pb-0-text-0').element as HTMLTextAreaElement).value).toBe('fiscal');
  });

  it('what takes rows of data is never typed: only a datum of the automation goes there', async () => {
    const lines = { name: 'lines', type: 'array', required: true, item: { type: 'object', choices: [] } };
    const s = await list(lines, '');
    expect(s.find('pb-text-0').exists()).toBe(false);
    expect(s.wrapper.text()).toContain('Aquí solo cabe un dato de la automatización');
    await click(s.find('pb-insert').element);
    expect(s.emitted()).toEqual(['steps.s1.number']);
    const filled = await list(lines, [{ description: 'Corte' }]);
    expect(filled.wrapper.text()).toContain('Ya relleno');
    expect(filled.wrapper.text()).not.toContain('{');
    const typed = await list(lines, 'Corte 20');
    expect((typed.find('pb-text-0').element as HTMLTextAreaElement).value).toBe('Corte 20');
  });
});

describe('ParamBox: a figure typed with the point of the thousands, with the Hub in Spanish (hub#4284)', () => {
  async function typed(type: string, text: string): Promise<unknown> {
    const s = await setup({ name: 'stock', type }, '');
    const box = s.find('pb-text-0');
    (box.element as HTMLTextAreaElement).value = text;
    await box.trigger('input');
    expect((box.element as HTMLTextAreaElement).value).toBe(text);
    return s.emitted().at(-1);
  }

  it('a whole number is read as every whole-number field of the Hub reads it: «1.000» is a thousand', async () => {
    expect(await typed('integer', '1.000')).toBe(1000);
    expect(await typed('integer', '2.500')).toBe(2500);
    expect(await typed('integer', '12')).toBe(12);
  });

  it('a figure with decimals reads its thousands, and «1.000», which reads two ways, stays as typed', async () => {
    expect(await typed('number', '1.000,50')).toBe(1000.5);
    expect(await typed('number', '1.000')).toBe('1.000');
  });

  it('a text is left as it is', async () => {
    expect(await typed('string', '1.000')).toBe('1.000');
  });
});

describe('ParamBox before the actions of the apps are read: what it takes is not known yet', () => {
  it('nothing is typed until they are in: «1.000» typed as a text would be kept unread', async () => {
    const s = await setup({ name: 'stock', type: 'integer' }, 5);
    await s.wrapper.setProps({ catalog: null, field: undefined });
    const box = () => s.find('pb-text-0').element as HTMLTextAreaElement;
    expect([box().value, box().readOnly]).toEqual(['5', true]);
    await s.wrapper.setProps({ catalog: TASK_CATALOG, field: field({ name: 'stock', type: 'integer' }) });
    expect(box().readOnly).toBe(false);
  });

  it('a datum of the automation is inserted all the same', async () => {
    const s = await setup({ type: 'string' }, '');
    await s.wrapper.setProps({ catalog: null, field: undefined });
    await click(s.find('pb-insert').element);
    expect(s.emitted()).toEqual(['steps.s1.number']);
  });
});
