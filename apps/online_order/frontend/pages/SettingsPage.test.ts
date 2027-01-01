// Online orders → Settings (ONLINE_ORDER-F07, F12, F13): «Accept orders automatically», «Order only within opening
// hours», «Orders ahead for pickup» and «Orders ahead for delivery», live (the factory ones, all off, until the business
// saves). «Save» sends only what was touched; with the hours, pickup or delivery on and the week of Schedules not
// confirmed, a notice says what only happens in the factory week, with a way to Schedules for whoever may change the
// hours. Below, the delivery zones and the order-ahead address to share.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import DeliveryZones from '../components/DeliveryZones.vue';
import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import { click, errorFrame, ionChecked, type MountOptions } from '../../../../base/frontend/__tests__/mount-in-shell';
import { flush, mountOnlineOrder, OWNER } from '../__tests__/mount-online-order';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/online_order';
import SettingsPage from './SettingsPage.vue';

const OP = 'online_order.settings.get';
const PICKUP_URL = 'http://tenant-a.localhost/p/tenant-a/order';
const FACTORY: SettingsOut = {
  auto_accept: false,
  only_when_open: false,
  pickup_orders: false,
  delivery_orders: false,
  pickup_url: PICKUP_URL,
  hours_confirmed: false,
};

/** The owner: changes the settings and the hours of Schedules. */
const SETTINGS_OWNER: SessionMe = withMenu('online_order', {
  ...OWNER,
  permissions: ['online_order.manage_settings', 'schedule.change'],
});

type Control = HTMLElement & { checked?: boolean; disabled?: boolean };

async function setup(options: MountOptions = {}) {
  const m = await mountOnlineOrder(SettingsPage, { path: '/online_order/settings', session: SETTINGS_OWNER, ...options });
  await m.live();
  const field = (name: string) => m.inDoc(`online-order-settings-${name}`) as Control | null;
  return { ...m, field, show: (data: SettingsOut, frame = 1) => m.result(OP, data, {}, frame) };
}

describe('SettingsPage', () => {
  it('paints the four switches off from the factory, each with what it does', async () => {
    const s = await setup();
    expect(s.field('loading')?.textContent).toContain('Loading…');
    await s.show(FACTORY);
    const fields = ['auto_accept', 'only_when_open', 'pickup_orders', 'delivery_orders'] as const;
    expect(fields.map((name) => s.field(name)?.textContent?.trim())).toEqual([
      'Accept orders automatically',
      'Order only within opening hours',
      'Orders ahead for pickup',
      'Orders ahead for delivery',
    ]);
    expect(fields.map((name) => s.field(name)?.checked)).toEqual([false, false, false, false]);
    const hints = fields.map((name) => s.field(`${name}-hint`)?.textContent ?? '');
    expect(hints[0]).toContain('without anyone accepting it');
    expect(hints[1]).toContain('does not let orders be sent');
    expect(hints[2]).toContain('not taking pickup orders right now');
    expect(hints[2]).toContain('order-ahead address');
    expect(hints[3]).toContain('delivery zones');
    expect(s.field('save')?.disabled).toBe(true);
    expect(s.field('hours')).toBeNull();
  });

  it('saves only what was touched and says so', async () => {
    const s = await setup();
    await s.show(FACTORY);
    s.answer(200, { ...FACTORY, auto_accept: true });
    await ionChecked(s.field('auto_accept'), true);
    await click(s.field('save'));
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/online_order/settings', query: {}, body: { auto_accept: true } },
    ]);
    expect(s.field('saved')?.textContent).toContain('Settings saved.');
    // Enter in the form saves too (Ionic puts a hidden submit button in it).
    s.answer(200, { ...FACTORY, auto_accept: true, only_when_open: true });
    await ionChecked(s.field('only_when_open'), true);
    await pressEnter(s.inDoc('online-order-settings'));
    expect(s.sent().at(-1)?.body).toEqual({ only_when_open: true });
  });

  it('with the hours on and the week of Schedules not confirmed, says so and leads to Schedules', async () => {
    const s = await setup();
    await s.show(FACTORY);
    await ionChecked(s.field('only_when_open'), true);
    expect(s.field('hours')?.textContent).toContain(
      'Your opening hours are still the factory ones, Monday to Friday from 9:00\u202fAM to 6:00\u202fPM: the tables will only be able to order then.',
    );
    await click(s.field('to-schedule'));
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/schedule/hours');
  });

  it('turns pickup on, sending only that', async () => {
    const s = await setup();
    await s.show(FACTORY);
    s.answer(200, { ...FACTORY, pickup_orders: true });
    await ionChecked(s.field('pickup_orders'), true);
    await click(s.field('save'));
    expect(s.sent().at(-1)?.body).toEqual({ pickup_orders: true });
  });

  it('with pickup on and the week of Schedules not confirmed, says the customers only pick up then', async () => {
    const s = await setup();
    await s.show({ ...FACTORY, pickup_orders: true });
    expect(s.field('hours')?.textContent).toContain('customers will only be able to pick up then');
    expect(s.field('hours')?.textContent).not.toContain('tables will only');
    // With the tables' hours on too, one sentence says both.
    await ionChecked(s.field('only_when_open'), true);
    expect(s.field('hours')?.textContent?.match(/factory ones/g)).toHaveLength(1);
    expect(s.field('hours')?.textContent).toContain('the tables will only be able to order and the customers to pick up then');
  });

  it('shows the order-ahead address to share, on or off', async () => {
    const s = await setup();
    await s.show(FACTORY);
    expect(s.inDoc('online-order-pickup-title')?.textContent?.trim()).toBe('Order-ahead address');
    expect(s.inDoc('online-order-pickup-url')?.textContent).toBe(PICKUP_URL);
  });

  it('turns delivery on, sending only that', async () => {
    const s = await setup();
    await s.show(FACTORY);
    s.answer(200, { ...FACTORY, delivery_orders: true });
    await ionChecked(s.field('delivery_orders'), true);
    await click(s.field('save'));
    expect(s.sent().at(-1)?.body).toEqual({ delivery_orders: true });
  });

  it('lists the delivery zones, told whether delivery is on as soon as its switch moves', async () => {
    const s = await setup();
    await s.show(FACTORY);
    const zones = () => s.wrapper.findComponent(DeliveryZones);
    expect(zones().props('deliveryOn')).toBe(false);
    await ionChecked(s.field('delivery_orders'), true);
    expect(zones().props('deliveryOn')).toBe(true);
  });

  it('with delivery on and the week of Schedules not confirmed, says the customers only get deliveries then', async () => {
    const s = await setup();
    await s.show({ ...FACTORY, delivery_orders: true });
    expect(s.field('hours')?.textContent).toContain('customers will only be able to get deliveries then');
    await ionChecked(s.field('pickup_orders'), true);
    expect(s.field('hours')?.textContent).toContain('customers will only be able to pick up or get deliveries then');
    await ionChecked(s.field('only_when_open'), true);
    expect(s.field('hours')?.textContent?.match(/factory ones/g)).toHaveLength(1);
    expect(s.field('hours')?.textContent).toContain(
      'the tables will only be able to order and the customers to pick up or get deliveries then',
    );
    await ionChecked(s.field('pickup_orders'), false);
    expect(s.field('hours')?.textContent).toContain('the tables will only be able to order and the customers to get deliveries then');
  });

  it('says nothing of the hours once the week is confirmed', async () => {
    const s = await setup();
    await s.show({ ...FACTORY, only_when_open: true, hours_confirmed: true });
    expect(s.field('hours')).toBeNull();
    // Confirmed somewhere else while the page is open: the notice goes.
    await s.show({ ...FACTORY, only_when_open: true }, 2);
    expect(s.field('hours')).not.toBeNull();
  });

  it('whoever may not change the hours is told, without a way to Schedules', async () => {
    const s = await setup({
      session: withMenu('online_order', { ...OWNER, permissions: ['online_order.manage_settings'] }),
    });
    await s.show({ ...FACTORY, only_when_open: true });
    expect(s.field('hours')).not.toBeNull();
    expect(s.field('to-schedule')).toBeNull();
  });

  it('whoever may not change the settings is told so, and sees no delivery zones', async () => {
    const s = await setup({ session: OWNER });
    await s.show(FACTORY);
    expect(s.field('forbidden')).not.toBeNull();
    expect(s.field('save')).toBeNull();
    expect(s.wrapper.findComponent(DeliveryZones).exists()).toBe(false);
  });

  it('says when the settings could not be loaded', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.field('load-error')?.textContent).toContain('The settings could not be loaded.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show({ ...FACTORY, only_when_open: true });
    expect(s.field('auto_accept')?.textContent?.trim()).toBe('Aceptar los pedidos automáticamente');
    expect(s.field('only_when_open')?.textContent?.trim()).toBe('Pedir solo dentro del horario');
    expect(s.field('pickup_orders')?.textContent?.trim()).toBe('Encargos para recoger');
    expect(s.field('delivery_orders')?.textContent?.trim()).toBe('Encargos a domicilio');
    expect(s.inDoc('online-order-pickup-title')?.textContent?.trim()).toBe('Dirección para encargar');
    expect(s.field('to-schedule')?.textContent?.trim()).toBe('Ir a Horarios');
    expect(s.field('save')?.textContent?.trim()).toBe('Guardar');
  });

  it('says the factory week in Spanish with the hours as Spanish writes them', async () => {
    const s = await setup({ locale: 'es' });
    await s.show({ ...FACTORY, only_when_open: true });
    expect(s.field('hours')?.textContent).toContain('Tu horario aún es el de fábrica, de lunes a viernes de 9:00 a 18:00: las mesas solo podrán pedir entonces.');
  });
});

describe('SettingsPage (ONLINE_ORDER-F07): left with a change discarded', () => {
  // «Order only within opening hours» turned on, not saved: its switch and the notice of the factory week that it brings
  // up both go back to the saved settings.
  itReleasesOnLeave(async () => {
    const s = await setup();
    await s.show(FACTORY);
    const fields = ['auto_accept', 'only_when_open', 'pickup_orders', 'delivery_orders'] as const;
    return {
      ...s,
      change: () => ionChecked(s.field('only_when_open'), true),
      shown: () => [fields.map((name) => s.field(name)?.checked), s.field('hours') !== null],
    };
  });
});
