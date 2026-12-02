// Online orders → Settings (ONLINE_ORDER-F07): «Accept orders automatically» and «Order only within opening hours»,
// live (the factory ones, both off, until the business saves). «Save» sends only what was touched; with the hours on
// and the week of Schedules not confirmed, a notice says the table orders only in the factory week, with a way to
// Schedules for whoever may change the hours.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import { click, errorFrame, ionChecked, type MountOptions } from '../../../../base/frontend/__tests__/mount-in-shell';
import { flush, mountOnlineOrder, OWNER } from '../__tests__/mount-online-order';
import type { SettingsOut } from '../operations';
import SettingsPage from './SettingsPage.vue';

const OP = 'online_order.settings.get';
const FACTORY: SettingsOut = { auto_accept: false, only_when_open: false, hours_confirmed: false };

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
  it('paints both switches off from the factory, each with what it does', async () => {
    const s = await setup();
    expect(s.field('loading')?.textContent).toContain('Loading…');
    await s.show(FACTORY);
    expect(s.field('auto_accept')?.textContent?.trim()).toBe('Accept orders automatically');
    expect(s.field('only_when_open')?.textContent?.trim()).toBe('Order only within opening hours');
    expect([s.field('auto_accept')?.checked, s.field('only_when_open')?.checked]).toEqual([false, false]);
    expect(s.field('auto_accept-hint')?.textContent).toContain('without anyone accepting it');
    expect(s.field('only_when_open-hint')?.textContent).toContain('does not let orders be sent');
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
    expect(s.field('hours')?.textContent).toContain('Monday to Friday');
    await click(s.field('to-schedule'));
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/schedule/hours');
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

  it('whoever may not change the settings is told so', async () => {
    const s = await setup({ session: OWNER });
    expect(s.field('forbidden')).not.toBeNull();
    expect(s.field('save')).toBeNull();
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
    expect(s.field('to-schedule')?.textContent?.trim()).toBe('Ir a Horarios');
    expect(s.field('save')?.textContent?.trim()).toBe('Guardar');
  });
});
