// The window of a delivery zone (ONLINE_ORDER-F13): «Add zone» asks for its Name, its Postal codes (separated by
// commas), its Minimum order and its Delivery charge, both in the business's money (empty or 0: no minimum, free);
// Edit opens it filled in and sends only what changed. «Save» waits while the name or the postal codes are missing
// and says which, and a postal code another zone already has is said under its field.
import { describe, expect, it } from 'vitest';

import { business, IN_YEN } from '../../../../base/frontend/__tests__/business';
import { expectSaveWaitsForMoney } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { click, ionValue, mountOnlineOrder, settle } from '../__tests__/mount-online-order';
import type { DeliveryZoneOut } from '../../../../frontend/generated/operation-types/online_order';
import DeliveryZoneFormModal from './DeliveryZoneFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; errorText?: string; helperText?: string; disabled?: boolean };

const CENTRE: DeliveryZoneOut = {
  id: 'z1',
  name: 'Centre',
  postal_codes: ['28001', '28002'],
  min_order: 1500,
  delivery_fee: 250,
};

async function setup(zone: DeliveryZoneOut | null = null, { locale = 'en', answered = true } = {}) {
  const m = await mountOnlineOrder(DeliveryZoneFormModal, {
    props: { open: false, zone },
    locale: locale as 'en' | 'es',
    business: answered ? business() : null,
  });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.live();
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`online-order-zone-form-${name}`) as Control;
  const save = () => m.inDoc('online-order-zone-form-submit') as Control;
  return { ...m, field, save };
}

async function fill(s: Awaited<ReturnType<typeof setup>>, values: Record<string, string>) {
  for (const [name, value] of Object.entries(values)) await ionValue(s.field(name), value, 'ionInput');
}

describe('DeliveryZoneFormModal: Add zone', () => {
  it('asks for the name, the postal codes, the minimum order and the delivery charge', async () => {
    const s = await setup();
    expect(s.inDoc('online-order-zone-form')?.getAttribute('aria-label')).toBe('New delivery zone');
    expect(['name', 'postal_codes', 'min_order', 'delivery_fee'].map((name) => s.field(name).label)).toEqual([
      'Name',
      'Postal codes',
      'Minimum order',
      'Delivery charge',
    ]);
    expect(s.field('postal_codes').helperText).toBe('Separated by commas: 28001, 28002, 28012');
    expect(s.field('min_order').helperText).toContain('without the delivery');
    expect(s.field('delivery_fee').helperText).toContain('free');
  });

  it('creates the zone with its postal codes, its minimum and its delivery in cents, and closes', async () => {
    const s = await setup();
    s.answer(201, CENTRE);
    await fill(s, { name: ' Centre ', postal_codes: '28001, 28002;28012\n', min_order: '15', delivery_fee: '2,50' });
    await click(s.save());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/online_order/delivery_zones',
        query: {},
        body: { name: 'Centre', postal_codes: ['28001', '28002', '28012'], min_order: 1500, delivery_fee: 250 },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an empty minimum and an empty delivery are no minimum and free', async () => {
    const s = await setup();
    s.answer(201, CENTRE);
    await fill(s, { name: 'Centre', postal_codes: '28001' });
    await click(s.save());
    expect(s.sent()[0].body).toEqual({ name: 'Centre', postal_codes: ['28001'], min_order: 0, delivery_fee: 0 });
  });

  it('waits for the name and then for a postal code, saying which is missing', async () => {
    const s = await setup();
    expect(s.save().disabled).toBe(true);
    expect(s.inDoc('online-order-zone-form-hint')?.textContent).toContain("Write the zone's name to continue.");
    await fill(s, { name: 'Centre', postal_codes: ' , ' });
    expect(s.save().disabled).toBe(true);
    expect(s.inDoc('online-order-zone-form-hint')?.textContent).toContain('Write at least one postal code to continue.');
    await fill(s, { postal_codes: '28001' });
    expect(s.save().disabled).toBe(false);
  });

  it('an amount that is not one says so and nothing is sent', async () => {
    const s = await setup();
    await fill(s, { name: 'Centre', postal_codes: '28001', delivery_fee: 'abc' });
    await click(s.save());
    expect(s.sent()).toEqual([]);
    expect(s.field('delivery_fee').errorText).toContain('This is not an amount.');
  });

  it('a postal code of another zone is said under the postal codes and the window stays open', async () => {
    const s = await setup();
    const message = 'Postal code 28001 is already in the North zone.';
    s.answer(409, { error: { code: 'online_order.postal_code_taken', message, fields: { postal_codes: message } } });
    await fill(s, { name: 'Centre', postal_codes: '28001' });
    await click(s.save());
    expect(s.field('postal_codes').errorText).toBe(message);
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('«Save» waits for the business’s money: an amount is read in its currency', async () => {
    const s = await setup(null, { answered: false });
    await fill(s, { name: 'Centre', postal_codes: '28001', delivery_fee: '2,50' });
    await expectSaveWaitsForMoney(
      { wrapper: s.wrapper, save: s.save, amount: () => s.field('delivery_fee'), sent: s.sent, settle },
      () => s.result('base.business.get', business()),
    );
  });
});

describe('DeliveryZoneFormModal: Edit', () => {
  it('opens with the zone and sends only what changed', async () => {
    const s = await setup(CENTRE);
    expect(s.inDoc('online-order-zone-form')?.getAttribute('aria-label')).toBe('Editing zone — Centre');
    expect(['name', 'postal_codes', 'min_order', 'delivery_fee'].map((name) => s.field(name).value)).toEqual([
      'Centre',
      '28001, 28002',
      '15.00',
      '2.50',
    ]);
    s.answer(200, { ...CENTRE, postal_codes: ['28001', '28002', '28012'], delivery_fee: 300 });
    await fill(s, { postal_codes: '28001, 28002, 28012', delivery_fee: '3' });
    await click(s.save());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/online_order/delivery_zones/update',
        query: {},
        body: { id: 'z1', postal_codes: ['28001', '28002', '28012'], delivery_fee: 300 },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('the money answering with the window open writes an untouched amount in its decimals and keeps a typed one', async () => {
    const s = await setup(CENTRE, { answered: false });
    await fill(s, { delivery_fee: '3' });
    await s.result('base.business.get', business(IN_YEN));
    await settle();
    expect([s.field('min_order').value, s.field('delivery_fee').value]).toEqual(['1500', '3']);
  });

  it('a postal code of another zone refused on editing is said under the postal codes, and is gone on opening again', async () => {
    const s = await setup(CENTRE);
    const message = 'Postal code 28034 is already in the North zone.';
    s.answer(409, { error: { code: 'online_order.postal_code_taken', message, fields: { postal_codes: message } } });
    await fill(s, { postal_codes: '28001, 28002, 28034' });
    await click(s.save());
    expect(s.field('postal_codes').errorText).toBe(message);
    await s.wrapper.setProps({ open: false });
    await settle();
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.field('postal_codes').value).toBe('28001, 28002');
    expect(s.field('postal_codes').errorText).toBeFalsy();
  });

  it('the same postal codes in another order are no change', async () => {
    const s = await setup(CENTRE);
    s.answer(200, { ...CENTRE, name: 'Old town' });
    await fill(s, { name: 'Old town', postal_codes: '28002,28001' });
    await click(s.save());
    expect(s.sent()[0].body).toEqual({ id: 'z1', name: 'Old town' });
  });
});

describe('DeliveryZoneFormModal in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup(CENTRE, { locale: 'es' });
    expect(s.inDoc('online-order-zone-form')?.getAttribute('aria-label')).toBe('Editando zona — Centre');
    expect(['name', 'postal_codes', 'min_order', 'delivery_fee'].map((name) => s.field(name).label)).toEqual([
      'Nombre',
      'Códigos postales',
      'Pedido mínimo',
      'Envío',
    ]);
    expect(s.field('postal_codes').value).toBe('28001, 28002');
    expect(s.field('min_order').value).toBe('15,00');
    expect(s.save().textContent?.trim()).toBe('Guardar');
  });
});
