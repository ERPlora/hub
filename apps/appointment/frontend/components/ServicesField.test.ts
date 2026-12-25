// The «Services» field of the booking and series panels: the services chosen, in order, as chips that
// can be removed, and a search of the bookable catalog to add one more (each once), each offered with its
// minutes and its price in the business's currency (BASE-F50).
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import type { ServiceFacts } from '../lib/pickers';
import { business, click, mountAppointment, page, POLISH, settle } from '../__tests__/mount-appointment';
import ServicesField from './ServicesField.vue';

async function setup(modelValue = [{ id: 'cut', label: 'Haircut' }], props: Record<string, unknown> = {}) {
  const facts = new Map<string, ServiceFacts>();
  const m = await mountAppointment(ServicesField, { props: { modelValue, facts, testid: 'appointment-form', ...props } });
  m.answerBy({ '/api/service/services/for_sale': [200, page([{ id: 'colour', name: 'Colour', price: 4500, duration_minutes: 60, is_bookable: true }])] });
  const combo = () => m.wrapper.findComponent(Combo);
  return { ...m, facts, combo };
}

describe('ServicesField', () => {
  it('hands its name to the search, so the window tells that a service added corrects a refusal of the services (hub#888)', async () => {
    const s = await setup([], { name: 'services', errorText: 'Check this field.' });
    await settle();
    const field = s.wrapper.get('ion-input[data-testid="appointment-form-service-add"]').element as HTMLElement & { name?: string };
    expect(field.name).toBe('services');
    expect(s.combo().props('errorText')).toBe('Check this field.');
  });

  it('shows the services chosen and adds one from the catalog, keeping its facts', async () => {
    const s = await setup();
    expect(s.find('appointment-form-service-cut').html()).toContain('Haircut');
    expect(s.combo().props('label')).toBe('Add a service');
    await (s.combo().props('search') as (q: string) => Promise<unknown>)('col');
    s.combo().vm.$emit('update:modelValue', { id: 'colour', label: 'Colour' });
    await settle();
    expect(s.wrapper.emitted('update:modelValue')?.at(-1)).toEqual([[{ id: 'cut', label: 'Haircut' }, { id: 'colour', label: 'Colour' }]]);
    expect(s.facts.get('colour')).toEqual({ name: 'Colour', minutes: 60, price: 4500, free: false });
  });

  it('empties the search after a pick, in the same field (a new one would orphan its open list)', async () => {
    const s = await setup();
    const field = s.wrapper.get('ion-input[data-testid="appointment-form-service-add"]').element as HTMLElement & { value?: string };
    field.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Col' } }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    await settle();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
    expect(s.wrapper.emitted('update:modelValue')?.at(-1)).toEqual([[{ id: 'cut', label: 'Haircut' }, expect.objectContaining({ id: 'colour', label: 'Colour' })]]);
    expect(field.value).toBe('');
    expect(s.wrapper.get('ion-input[data-testid="appointment-form-service-add"]').element).toBe(field);
  });

  it('never adds a service twice, and removes one', async () => {
    const s = await setup();
    s.combo().vm.$emit('update:modelValue', { id: 'cut', label: 'Haircut' });
    await settle();
    expect(s.wrapper.emitted('update:modelValue')).toBeUndefined();
    await click(s.wrapper.find('[aria-label="Remove Haircut"]').element);
    expect(s.wrapper.emitted('update:modelValue')?.at(-1)).toEqual([[]]);
  });

  it('tells the form around it that a service was removed, as a typed field does', async () => {
    const s = await setup();
    let heard = 0;
    s.wrapper.element.addEventListener('input', () => (heard += 1));
    await click(s.wrapper.find('[aria-label="Remove Haircut"]').element);
    expect(heard).toBe(1);
  });

  it('offers each service with its price in the business’s currency, a dash until it answers (hub#577, hub#947)', async () => {
    const s = await setup();
    const offered = () => (s.combo().props('search') as (q: string) => Promise<unknown>)('col');
    expect(await offered()).toEqual([{ id: 'colour', label: 'Colour', hint: '60 min · —' }]);
    await s.live();
    await s.result('base.business.get', business(POLISH));
    expect(await offered()).toEqual([{ id: 'colour', label: 'Colour', hint: '60 min · zł\u00a045.00' }]);
  });

  it('asks for the first service by its own name', async () => {
    const s = await setup([]);
    expect(s.combo().props('label')).toBe('Service');
  });
});
