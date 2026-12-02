// PickupFields (ONLINE_ORDER-F09): who orders ahead for pickup and when they come today. The name, the phone (a phone
// keyboard) and the pickup time, each with its label in the visitor's language, and the server's reason under the
// field it refused.
import { describe, expect, it } from 'vitest';

import { mountInShell } from '../__tests__/mount-online-order';
import { VISITOR } from '../__tests__/table-page';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { PickupIn } from '../operations';
import PickupFields from './PickupFields.vue';

const EMPTY: PickupIn = { name: '', phone: '', time: '' };

async function setup(fieldErrors: Record<string, string> = {}, locale: 'en' | 'es' = 'en') {
  const { wrapper } = await mountInShell(
    PickupFields,
    { props: { modelValue: EMPTY, fieldErrors }, locale, session: VISITOR },
    { path: '/p/casa-pepe/order', session: VISITOR, messages: { en, es } },
  );
  const field = (id: string) => wrapper.find(`[data-testid="oo-pickup-${id}"]`);
  /** A property Ionic's input takes as a property, not as an attribute. */
  const prop = (id: string, name: 'label' | 'type' | 'errorText') =>
    (field(id).element as unknown as Record<string, unknown>)[name];
  return { wrapper, field, prop };
}

describe('PickupFields', () => {
  it('asks the name, the phone with a phone keyboard and the pickup time', async () => {
    const { field, prop } = await setup();
    expect([prop('name', 'label'), prop('phone', 'label'), prop('phone', 'type')]).toEqual(['Name', 'Phone', 'tel']);
    expect(field('time').exists()).toBe(true);
  });

  it('gives each one typed, keeping the others', async () => {
    const { wrapper, field } = await setup();
    await field('name').trigger('ionInput', { detail: { value: 'Ana García' } });
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([{ ...EMPTY, name: 'Ana García' }]);
    await wrapper.setProps({ modelValue: { ...EMPTY, name: 'Ana García' } });
    await field('phone').trigger('ionInput', { detail: { value: '600 111 222' } });
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([{ ...EMPTY, name: 'Ana García', phone: '600 111 222' }]);
  });

  it('says the server’s reason under the field it refused', async () => {
    const { field, prop } = await setup({ 'pickup.phone': 'That mobile is not valid.', 'pickup.time': 'That time has passed.' });
    expect(prop('phone', 'errorText')).toBe('That mobile is not valid.');
    expect(field('phone').classes()).toContain('ion-invalid');
    expect(field('name').classes()).not.toContain('ion-invalid');
  });

  it('speaks Spanish', async () => {
    const { prop } = await setup({}, 'es');
    expect([prop('name', 'label'), prop('phone', 'label')]).toEqual(['Nombre', 'Teléfono']);
  });
});
