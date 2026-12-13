// Turning an app on or off with its switch (BASE-F18, F19, F23, F24): what is asked, sent and said, and the switch
// going back to the real state when nothing changed.
import * as shell from '@erplora/ui/shell';
import { applySurface, toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { sessionChanged } from '../lib/access';

import { app } from '../__tests__/app-row';
import {
  appActionLabel,
  flip,
  flipNow,
  freshEachTest,
  type Mounted,
  noteOf,
  open,
  PLANS,
  pressAppAction,
  rowOf,
  STOCK,
  STORE,
  switchState,
} from '../__tests__/apps-page';
import { confirmSpy } from '../__tests__/apps-page-spies';
import { ADMIN, EMPLOYEE, flush, passRefused, SIGNED } from '../__tests__/mount-base';
import type { AppList } from '../operations/apps';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/apps-page-spies')).componentsWithConfirmSpy(importOriginal));
vi.mock('../lib/access', async (importOriginal) => (await import('../__tests__/apps-page-spies')).accessWithSessionSpy(importOriginal));

freshEachTest();

// sale came with customer; task was chosen; flow is off and needs nothing; booking (off) needs schedule (off).
const SALE = app('sale', { name: 'Sales', requires: ['customer'], along_said: 'Customers turns off with it: only Sales needed it.' });
const CUSTOMER = app('customer', { name: 'Customers', chosen: false, required_by: ['sale'] });
const TASK = app('task', { name: 'Tasks' });
const FLOW = app('flow', { name: 'Flows', state: 'off', chosen: false, path: null });
const SCHEDULE = app('schedule', { name: 'Schedules', state: 'off', chosen: false, path: null });
const BOOKING = app('booking', {
  name: 'Bookings',
  state: 'off',
  chosen: false,
  path: null,
  requires: ['schedule'],
  along_said: 'Bookings needs Schedules: it turns on with it.',
});
const APPS: AppList = {
  apps: [SALE, CUSTOMER, TASK, FLOW, SCHEDULE, BOOKING, STOCK],
  country_name: 'Spain',
  store_url: STORE,
  plan_url: PLANS,
  max_apps: 20,
  enabled: 2,
};
const posted = (m: Mounted) => m.net.api.map((c) => [c.url, JSON.parse(String(c.init.body ?? '{}')) as Record<string, unknown>]);
const refusal = (status: number, error: Record<string, unknown>) => () => Response.json({ error }, { status });
/** The refusal's toast: it stays on screen until it is closed or the next change starts. */
const REFUSED = { id: 'apps-refused', duration: 0 };
const notice = (m: Mounted) => m.wrapper.find('[data-testid="apps-refused"], [data-testid="apps-limit"]');

describe('the switch of an app', () => {
  it('is on for an app on, off for one off, and named with the app and its state', async () => {
    const m = await open('/apps#all');
    await m.result(m.call, 'base.app.list', APPS);
    expect(switchState(m, 'sale')).toEqual({ checked: true, disabled: false, label: 'Sales: on' });
    expect(switchState(m, 'flow')).toEqual({ checked: false, disabled: false, label: 'Flows: off' });
    expect(rowOf(m, 'sale').text()).not.toContain('Turn off');
  });

  it('in Spanish', async () => {
    const m = await open('/apps#all', { locale: 'es' });
    await m.result(m.call, 'base.app.list', APPS);
    expect([switchState(m, 'sale').label, switchState(m, 'flow').label]).toEqual(['Sales: activada', 'Flows: sin activar']);
  });

  it('turned off, it asks with the app and what goes with it, turns it off and reads the menu again', async () => {
    confirmSpy.mockResolvedValue(true);
    const m = await open('/apps', {
      onApi: () => Response.json({ app: 'sale', state: 'off', chosen: false, along: [{ id: 'customer', name: 'Customers' }] }),
    });
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'sale', false);

    const asked = confirmSpy.mock.calls[0][0];
    expect([asked.title, asked.tone]).toEqual(['Turn off Sales?', 'danger']);
    expect(asked.message).toBe(
      'It leaves the menu for everyone in this business. Nothing is deleted: turned on again, it has its data. ' +
        'Customers turns off with it: only Sales needed it.',
    );
    expect(posted(m)).toEqual([['/api/apps/disable', { app: 'sale' }]]);
    expect(vi.mocked(toastSuccess).mock.calls[0][0]).toBe('Sales is off. Also turned off: Customers.');
    expect(sessionChanged).toHaveBeenCalledTimes(1);
  });

  it('cancelled, nothing is sent and the switch is on again', async () => {
    confirmSpy.mockResolvedValue(false);
    const m = await open();
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'task', false);
    expect(m.net.api).toEqual([]);
    expect(sessionChanged).not.toHaveBeenCalled();
    expect(switchState(m, 'task').checked).toBe(true);
  });

  it('one another app on needs says which to turn off first, without asking or sending, and stays on', async () => {
    const m = await open();
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'customer', false);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(m.net.api).toEqual([]);
    expect(toastError).toHaveBeenCalledWith('Turn off Sales first.', REFUSED);
    expect(notice(m).exists()).toBe(false);
    expect(switchState(m, 'customer').checked).toBe(true);
  });

  it('a 409 from the server says its words, which name every app, also one the screen does not list', async () => {
    confirmSpy.mockResolvedValue(true);
    const m = await open('/apps', {
      locale: 'es',
      onApi: refusal(409, {
        code: 'base.app_required',
        message: 'Desactiva antes Pedidos online.',
        required_by: ['online_order'],
      }),
    });
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'task', false);
    expect(toastError).toHaveBeenCalledWith('Desactiva antes Pedidos online.', REFUSED);
    expect(switchState(m, 'task').checked).toBe(true);
  });

  it('an app that refuses to go off says its reason', async () => {
    confirmSpy.mockResolvedValue(true);
    const m = await open('/apps', {
      onApi: refusal(409, { code: 'base.app_vetoed', message: 'VeriFactu has records the AEAT has not accepted yet.', app: 'task' }),
    });
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'task', false);
    expect(toastError).toHaveBeenCalledWith('VeriFactu has records the AEAT has not accepted yet.', REFUSED);
  });

  it('a refusal stays until it is closed, and the next change takes it away', async () => {
    confirmSpy.mockResolvedValue(true);
    let answer = refusal(409, { code: 'base.app_vetoed', message: 'Send the pending records first.', app: 'task' });
    const m = await open('/apps', { onApi: () => answer() });
    await m.result(m.call, 'base.app.list', APPS);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    try {
      flipNow(m, 'task', false);
      await vi.advanceTimersByTimeAsync(60_000);
    } finally {
      vi.useRealTimers();
    }
    await flush();
    expect(toastError).toHaveBeenCalledWith('Send the pending records first.', REFUSED);
    const dismissed = vi.spyOn(shell, 'dismissToast');
    answer = () => Response.json({ app: 'task', state: 'off', chosen: false, along: [] });
    await flip(m, 'task', false);
    expect(dismissed).toHaveBeenCalledWith('apps-refused');
    expect(toastError).toHaveBeenCalledOnce();
    dismissed.mockRestore();
  });

  it('turned on, an app that needs nothing goes on at once and reads the menu again', async () => {
    const m = await open('/apps#all', { onApi: () => Response.json({ app: 'flow', state: 'on', chosen: true, along: [] }) });
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'flow', true);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(posted(m)).toEqual([['/api/apps/enable', { app: 'flow' }]]);
    expect(vi.mocked(toastSuccess).mock.calls[0][0]).toBe('Flows is on.');
    expect(sessionChanged).toHaveBeenCalledTimes(1);
  });

  it('turned on, an app that needs others off asks first, naming them', async () => {
    confirmSpy.mockResolvedValue(true);
    const m = await open('/apps#all', {
      onApi: () => Response.json({ app: 'booking', state: 'on', chosen: true, along: [{ id: 'schedule', name: 'Schedules' }] }),
    });
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'booking', true);
    const asked = confirmSpy.mock.calls[0][0];
    expect([asked.title, asked.message]).toEqual(['Turn on Bookings?', 'Bookings needs Schedules: it turns on with it.']);
    expect(posted(m)).toEqual([['/api/apps/enable', { app: 'booking' }]]);
    expect(vi.mocked(toastSuccess).mock.calls[0][0]).toBe('Bookings is on. Also turned on: Schedules.');
  });

  it('says what else its switch changes as the list says it, never working it out from what each app needs', async () => {
    confirmSpy.mockResolvedValue(false);
    // The server reads what the rows do not show: here Tasks comes along with Printing (one whose tables failed to be
    // made comes along again), and Customers stays when Kitchen goes off (the business's country keeps it on).
    const PRINTING = app('printing', {
      name: 'Printing',
      state: 'off',
      chosen: false,
      path: null,
      requires: ['task'],
      along_said: 'Printing needs Tasks: it turns on with it.',
    });
    const KITCHEN = app('kitchen', { name: 'Kitchen', requires: ['customer'], along_said: '' });
    const KEPT = app('customer', { name: 'Customers', chosen: false, required_by: ['kitchen'] });
    const m = await open('/apps#all');
    await m.result(m.call, 'base.app.list', { ...APPS, apps: [TASK, KEPT, PRINTING, KITCHEN] });
    await flip(m, 'printing', true);
    expect(confirmSpy.mock.calls[0][0].message).toBe('Printing needs Tasks: it turns on with it.');
    await flip(m, 'kitchen', false);
    expect(confirmSpy.mock.calls[1][0].message).toBe(
      'It leaves the menu for everyone in this business. Nothing is deleted: turned on again, it has its data.',
    );
    expect(posted(m)).toEqual([]);
  });

  it('while one change is sent its switch waits with a spinner and no other can start; a failure says so and puts it back', async () => {
    let answer: (response: Response) => void = () => undefined;
    const m = await open('/apps#all', { onApi: () => new Promise<Response>((resolve) => (answer = resolve)) });
    await m.result(m.call, 'base.app.list', APPS);
    await flip(m, 'flow', true);
    expect(switchState(m, 'flow')).toMatchObject({ checked: true, disabled: true });
    expect(rowOf(m, 'flow').find('ion-spinner').exists()).toBe(true);
    expect(switchState(m, 'task').disabled).toBe(true);
    answer(Response.json({ error: { code: 'internal_error', message: 'Boom.' } }, { status: 500 }));
    await flush();
    expect(toastError).toHaveBeenCalledWith('Flows could not be changed: Boom.', REFUSED);
    expect(switchState(m, 'flow')).toMatchObject({ checked: false, disabled: false });
    expect(switchState(m, 'task').disabled).toBe(false);
  });

  it('who does not run the business has no switch', async () => {
    const m = await open('/apps#all', { session: EMPLOYEE });
    await m.result(m.call, 'base.app.list', APPS);
    expect(m.wrapper.find('ion-toggle').exists()).toBe(false);
  });
});

describe('the plan’s limit', () => {
  const LIMIT = refusal(402, { code: 'base.app_limit_reached', message: 'server words', max_apps: 20, enabled: 20 });
  const AT_LIMIT = 'You have reached the 20-app limit of your plan. Upgrade your plan or turn one off.';

  /** The options of the last limit toast. */
  const limitToast = () => vi.mocked(toastWarning).mock.calls.at(-1)?.[1] as { id: string; duration: number; action?: { label: string; run: () => void } };

  /** Taps the limit toast's «Upgrade plan» as a person does, a new tab open, and says where the tab went and with what pass. */
  async function followUpgrade(m: Mounted): Promise<{ next?: string; to: string }> {
    const tab = { opener: {} as unknown, location: { href: 'about:blank' } };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    try {
      limitToast().action!.run();
      await flush();
      const pass = m.net.api.filter((call) => call.url.includes('/saas-pass')).at(-1);
      const next = pass ? (JSON.parse(pass.init.body as string) as { next: string }).next : undefined;
      return { next, to: tab.location.href };
    } finally {
      open.mockRestore();
    }
  }

  it('says so in a toast that stays until it is closed, with «Upgrade plan» for the owner on the web, and the switch goes back off', async () => {
    const m = await open('/apps#all', { onApi: LIMIT });
    await m.result(m.call, 'base.app.list', { ...APPS, enabled: 20 });
    await flip(m, 'flow', true);
    expect(toastWarning).toHaveBeenCalledWith(AT_LIMIT, { id: 'apps-limit', duration: 0, action: { label: 'Upgrade plan', run: expect.any(Function) } });
    expect(notice(m).exists()).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
    expect(sessionChanged).not.toHaveBeenCalled();
    expect(switchState(m, 'flow').checked).toBe(false);
  });

  it('to an administrator, says so without «Upgrade plan»: only the owner buys', async () => {
    const m = await open('/apps#all', { onApi: LIMIT, session: ADMIN });
    await m.result(m.call, 'base.app.list', { ...APPS, enabled: 20 });
    await flip(m, 'flow', true);
    expect(toastWarning).toHaveBeenCalledWith(AT_LIMIT, { id: 'apps-limit', duration: 0, action: undefined });
  });

  /** The Apps store at the plan's limit, its toast out, with `pass` as what signing the pass answers. */
  async function atTheLimit(pass: () => Response) {
    const m = await open('/apps#all', { onApi: (call) => (call.url.includes('/saas-pass') ? pass() : LIMIT()) });
    await m.result(m.call, 'base.app.list', { ...APPS, enabled: 20 });
    await flip(m, 'flow', true);
    return m;
  }

  it('its «Upgrade plan» goes with the pass, already signed in on erplora.com', async () => {
    const m = await atTheLimit(() => Response.json({ url: SIGNED }));
    expect(await followUpgrade(m)).toEqual({ next: 'plan', to: SIGNED });
  });

  it('when the pass cannot be signed, its «Upgrade plan» opens the business’s plans as usual', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const m = await atTheLimit(passRefused);
    expect(await followUpgrade(m)).toEqual({ next: 'plan', to: PLANS });
    error.mockRestore();
  });

  it('in Spanish, and inside the installed app without «Upgrade plan»', async () => {
    applySurface('mobile');
    const m = await open('/apps#all', {
      locale: 'es',
      onApi: refusal(402, { code: 'base.app_limit_reached', message: 'server words', max_apps: 20, enabled: 21 }),
    });
    await m.result(m.call, 'base.app.list', { ...APPS, enabled: 21 });
    await flip(m, 'flow', true);
    expect(toastWarning).toHaveBeenCalledWith('Has llegado al límite de 20 apps de tu plan. Mejora el plan o desactiva una.', {
      id: 'apps-limit',
      duration: 0,
      action: undefined,
    });
  });
});

describe('a paid app without its right', () => {
  it('cannot be switched on: «Upgrade plan» opens erplora.com’s Store in a new tab for the owner on the web', async () => {
    const clicked: string[][] = [];
    const opened = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push([this.href, this.target, this.rel]);
    });
    const m = await open('/apps#all');
    await m.result(m.call, 'base.app.list', APPS);
    expect(switchState(m, 'stock')).toMatchObject({ checked: false, disabled: true });
    expect(await appActionLabel(m, 'stock', 'plans')).toBe('Upgrade plan: Stock');
    expect(rowOf(m, 'stock').find('[data-testid="apps-row-stock-plans"]').text()).toBe('Upgrade plan');
    await pressAppAction(m, 'stock', 'plans');
    // Clicked as its link would be, so the installed app hands it to the system browser (`openExternalLink`).
    expect(clicked).toEqual([[STORE, '_blank', 'noopener']]);
    expect(noteOf(m, 'stock').exists()).toBe(false);
    opened.mockRestore();
  });

  it('inside the installed app it sells nothing: it says where it is bought', async () => {
    applySurface('mobile');
    const m = await open('/apps#all');
    await m.result(m.call, 'base.app.list', APPS);
    expect(await appActionLabel(m, 'stock', 'plans')).toBeUndefined();
    expect(noteOf(m, 'stock').text()).toBe('Subscribed to on erplora.com, from your ERPlora account.');
  });
});
