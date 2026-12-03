// AheadFields (ONLINE_ORDER-F09, ONLINE_ORDER-F14): who orders ahead, how and when. Pickup or delivery to choose when
// the business offers both; the name, the phone (a phone keyboard) and the time, and for delivery the address and the
// postal code, each with its label in the visitor's language and the server's reason under the field it refused.
import { describe, expect, it } from 'vitest';

import { mountInShell } from '../__tests__/mount-online-order';
import { VISITOR } from '../__tests__/table-page';
import { type AheadDetails, NO_DETAILS, type Way } from '../lib/ahead';
import en from '../locale/en.json';
import es from '../locale/es.json';
import AheadFields from './AheadFields.vue';

const DELIVERY: AheadDetails = { ...NO_DETAILS, way: 'delivery' };

interface Setup {
  details?: AheadDetails;
  ways?: Way[];
  fieldErrors?: Record<string, string>;
  locale?: 'en' | 'es';
}

async function setup({ details = NO_DETAILS, ways = ['pickup'], fieldErrors = {}, locale = 'en' }: Setup = {}) {
  const { wrapper } = await mountInShell(
    AheadFields,
    { props: { modelValue: details, ways, fieldErrors }, locale, session: VISITOR },
    { path: '/p/casa-pepe/order', session: VISITOR, messages: { en, es } },
  );
  const field = (id: string) => wrapper.find(`[data-testid="oo-${id}"]`);
  /** A property Ionic's input takes as a property, not as an attribute. */
  const prop = (id: string, name: 'label' | 'type' | 'errorText' | 'name' | 'helperText') =>
    (field(id).element as unknown as Record<string, unknown>)[name];
  const typed = () => wrapper.emitted('update:modelValue')?.at(-1);
  return { wrapper, field, prop, typed };
}

describe('AheadFields for pickup', () => {
  it('asks the name, the phone with a phone keyboard and the pickup time', async () => {
    const { field, prop } = await setup();
    expect([prop('pickup-name', 'label'), prop('pickup-phone', 'label'), prop('pickup-phone', 'type')]).toEqual([
      'Name',
      'Phone',
      'tel',
    ]);
    expect(prop('pickup-time', 'label')).toBe('Pickup time');
    expect(field('delivery-address').exists()).toBe(false);
  });

  it('offers no choice when the business only takes pickup orders', async () => {
    const { field } = await setup();
    expect(field('ahead-way-pickup').exists()).toBe(false);
  });

  it('gives each one typed, keeping the others', async () => {
    const { wrapper, field, typed } = await setup();
    await field('pickup-name').trigger('ionInput', { detail: { value: 'Ana García' } });
    expect(typed()).toEqual([{ ...NO_DETAILS, name: 'Ana García' }]);
    await wrapper.setProps({ modelValue: { ...NO_DETAILS, name: 'Ana García' } });
    await field('pickup-phone').trigger('ionInput', { detail: { value: '600 111 222' } });
    expect(typed()).toEqual([{ ...NO_DETAILS, name: 'Ana García', phone: '600 111 222' }]);
  });

  it('says the server’s reason under the field it refused', async () => {
    const { field, prop } = await setup({
      fieldErrors: { 'pickup.phone': 'That mobile is not valid.', 'pickup.time': 'That time has passed.' },
    });
    expect(prop('pickup-phone', 'errorText')).toBe('That mobile is not valid.');
    expect(field('pickup-phone').classes()).toContain('ion-invalid');
    expect(field('pickup-name').classes()).not.toContain('ion-invalid');
  });

  it('speaks Spanish', async () => {
    const { prop } = await setup({ locale: 'es' });
    expect([prop('pickup-name', 'label'), prop('pickup-phone', 'label')]).toEqual(['Nombre', 'Teléfono']);
    expect(prop('pickup-time', 'label')).toBe('Hora de recogida');
  });
});

describe('AheadFields for delivery', () => {
  it('lets the customer choose pickup or delivery when the business offers both', async () => {
    const { field, typed } = await setup({ ways: ['pickup', 'delivery'] });
    expect(field('ahead-way-pickup').attributes('aria-pressed')).toBe('true');
    expect(field('ahead-way-delivery').attributes('aria-pressed')).toBe('false');
    await field('ahead-way-delivery').trigger('click');
    expect(typed()).toEqual([DELIVERY]);
  });

  it('asks also the address and the postal code, and the delivery time', async () => {
    const { field, prop } = await setup({ details: DELIVERY, ways: ['pickup', 'delivery'] });
    expect(field('ahead-way-delivery').attributes('aria-pressed')).toBe('true');
    expect([prop('delivery-address', 'label'), prop('delivery-postal-code', 'label')]).toEqual([
      'Address',
      'Postal code',
    ]);
    expect(prop('delivery-address', 'helperText')).toBe('Street, number, floor and door');
    expect(prop('pickup-time', 'label')).toBe('Delivery time');
  });

  it('gives the address and the postal code typed', async () => {
    const { wrapper, field, typed } = await setup({ details: DELIVERY, ways: ['delivery'] });
    await field('delivery-address').trigger('ionInput', { detail: { value: 'Calle Mayor 3, 2.º B' } });
    expect(typed()).toEqual([{ ...DELIVERY, address: 'Calle Mayor 3, 2.º B' }]);
    await wrapper.setProps({ modelValue: { ...DELIVERY, address: 'Calle Mayor 3, 2.º B' } });
    await field('delivery-postal-code').trigger('ionInput', { detail: { value: '28001' } });
    expect(typed()).toEqual([{ ...DELIVERY, address: 'Calle Mayor 3, 2.º B', postal_code: '28001' }]);
  });

  it('offers no choice when the business only takes delivery orders', async () => {
    const { field } = await setup({ details: DELIVERY, ways: ['delivery'] });
    expect(field('ahead-way-delivery').exists()).toBe(false);
    expect(field('delivery-address').exists()).toBe(true);
  });

  it('names each field after delivery and says the server’s reason under it', async () => {
    const { field, prop } = await setup({
      details: DELIVERY,
      ways: ['delivery'],
      fieldErrors: { 'delivery.postal_code': 'We do not deliver to that postal code.', 'delivery.address': 'Required.' },
    });
    const fields = ['pickup-name', 'pickup-phone', 'delivery-address', 'delivery-postal-code', 'pickup-time'];
    expect(fields.map((id) => prop(id, 'name'))).toEqual([
      'delivery.name',
      'delivery.phone',
      'delivery.address',
      'delivery.postal_code',
      'delivery.time',
    ]);
    expect(prop('delivery-postal-code', 'errorText')).toBe('We do not deliver to that postal code.');
    expect(prop('delivery-address', 'errorText')).toBe('Required.');
    expect(field('delivery-address').classes()).toContain('ion-invalid');
  });

  it('speaks Spanish', async () => {
    const { field, prop } = await setup({ details: DELIVERY, ways: ['pickup', 'delivery'], locale: 'es' });
    expect([field('ahead-way-pickup').text(), field('ahead-way-delivery').text()]).toEqual([
      'Para recoger',
      'A domicilio',
    ]);
    expect([prop('delivery-address', 'label'), prop('delivery-postal-code', 'label')]).toEqual([
      'Dirección',
      'Código postal',
    ]);
    expect(prop('delivery-address', 'helperText')).toBe('Calle, número, piso y puerta');
    expect(prop('pickup-time', 'label')).toBe('Hora de entrega');
  });
});
