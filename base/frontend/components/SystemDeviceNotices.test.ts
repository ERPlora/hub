import { ANDROID_NOTIFICATIONS, type NativeBridge, toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { flush, mountBase } from '../__tests__/mount-base';
import SystemDeviceNotices from './SystemDeviceNotices.vue';

const CHECK = 'plugin:erplora-android|check_permissions';
const REQUEST = 'plugin:erplora-android|request_permissions';
const OPEN = 'plugin:erplora-android|open_app_settings';
const REFUSED = { [ANDROID_NOTIFICATIONS]: false };
const ALLOWED = { [ANDROID_NOTIFICATIONS]: true };

const CARD = '[data-testid="system-device-notices"]';
const TURN_ON = '[data-testid="system-device-notices-turn-on"]';
const OPEN_SETTINGS = '[data-testid="system-device-notices-open-settings"]';
const HINT = '[data-testid="system-device-notices-hint"]';

/** The installed app, answering each command with what `answers` says (a thrown answer is a refusal). */
function installedApp(answers: Record<string, () => unknown>) {
  const invoke = vi.fn(async (command: string) => (answers[command] ? answers[command]() : null));
  return { invoke } satisfies NativeBridge;
}

const mounted: Array<{ unmount: () => void }> = [];

async function system(bridge: NativeBridge, sources = ['appointment.booked'], locale: 'en' | 'es' = 'en') {
  const m = await mountBase(SystemDeviceNotices, { props: { bridge }, locale });
  mounted.push(m.wrapper);
  await m.result(await m.live(), 'base.notice.list', { notices: [], sources });
  await flush();
  return m;
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  vi.mocked(toastSuccess).mockClear();
});

describe('SystemDeviceNotices — the notices of this device, in System', () => {
  it('on an Android that refuses them, while the person hears some notice, says so with «Turn on notices»', async () => {
    const m = await system(installedApp({ [CHECK]: () => REFUSED }));

    expect(m.client.stream.subscriptions('base.notice.list').map((sub) => sub.params)).toEqual([{}]);
    expect(m.wrapper.get(CARD).text()).toContain('Notices are off');
    expect(m.wrapper.get(TURN_ON).text()).toBe('Turn on notices');
    expect(m.wrapper.find(OPEN_SETTINGS).exists()).toBe(false);
  });

  it('says nothing while nothing on this business would notify this person', async () => {
    const m = await system(installedApp({ [CHECK]: () => REFUSED }), []);

    expect(m.wrapper.find(CARD).exists()).toBe(false);
  });

  it.each([
    ['Android lets the app notify', () => ALLOWED],
    ['there is no such permission (below Android 13, a computer)', () => ({})],
    [
      'the app cannot say',
      () => {
        throw new Error('plugin erplora-android not found');
      },
    ],
  ])('says nothing where %s', async (_case, answer) => {
    const m = await system(installedApp({ [CHECK]: answer }));

    expect(m.wrapper.find(CARD).exists()).toBe(false);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('«Turn on notices» asks Android again; allowed, the card goes and says it is done', async () => {
    const bridge = installedApp({ [CHECK]: () => REFUSED, [REQUEST]: () => ALLOWED });
    const m = await system(bridge);

    await m.wrapper.get(TURN_ON).trigger('click');
    await flush();

    expect(bridge.invoke).toHaveBeenCalledWith(REQUEST, { permissions: [ANDROID_NOTIFICATIONS] });
    expect(m.wrapper.find(CARD).exists()).toBe(false);
    expect(toastSuccess).toHaveBeenCalledWith('Done: this device will let you know when something needs your attention.');
  });

  it('when Android no longer asks, offers «Open settings», which opens the app in the device settings', async () => {
    const bridge = installedApp({ [CHECK]: () => REFUSED, [REQUEST]: () => REFUSED });
    const m = await system(bridge);

    await m.wrapper.get(TURN_ON).trigger('click');
    await flush();
    expect(m.wrapper.get(HINT).text()).toBe('Your device no longer asks: turn them on in its settings.');
    expect(m.wrapper.find(TURN_ON).exists()).toBe(false);

    await m.wrapper.get(OPEN_SETTINGS).trigger('click');
    await flush();
    expect(bridge.invoke).toHaveBeenCalledWith(OPEN);
    expect(m.wrapper.find(CARD).exists()).toBe(true);
  });

  it('where the settings cannot be opened, says where to go instead of staying silent', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bridge = installedApp({
      [CHECK]: () => REFUSED,
      [REQUEST]: () => REFUSED,
      [OPEN]: () => {
        throw new Error('command open_app_settings not found');
      },
    });
    const m = await system(bridge);

    await m.wrapper.get(TURN_ON).trigger('click');
    await flush();
    await m.wrapper.get(OPEN_SETTINGS).trigger('click');
    await flush();

    expect(m.wrapper.get(HINT).text()).toBe(
      "The settings could not be opened. Open your device's settings, find ERPlora and turn on its notifications.",
    );
    expect(m.wrapper.find(OPEN_SETTINGS).exists()).toBe(false);
    warn.mockRestore();
  });

  it('coming back to the app reads Android again: turned on in the settings, the card goes', async () => {
    let status: Record<string, boolean> = REFUSED;
    const m = await system(installedApp({ [CHECK]: () => status }));
    expect(m.wrapper.find(CARD).exists()).toBe(true);

    status = ALLOWED;
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();

    expect(m.wrapper.find(CARD).exists()).toBe(false);
    expect(toastSuccess).toHaveBeenCalledOnce();
  });

  it('Android is read again only when the app comes back, and never once System is left', async () => {
    const bridge = installedApp({ [CHECK]: () => REFUSED });
    const reads = () => bridge.invoke.mock.calls.filter(([command]) => command === CHECK).length;
    const m = await system(bridge);
    expect(reads()).toBe(1);

    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(reads()).toBe(1);
    visibility.mockRestore();

    m.wrapper.unmount();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(reads()).toBe(1);
  });

  it('speaks Spanish', async () => {
    const bridge = installedApp({ [CHECK]: () => REFUSED, [REQUEST]: () => REFUSED });
    const m = await system(bridge, ['kitchen.order'], 'es');

    expect(m.wrapper.get(CARD).text()).toContain('Los avisos están desactivados');
    expect(m.wrapper.get(TURN_ON).text()).toBe('Activar los avisos');
    await m.wrapper.get(TURN_ON).trigger('click');
    await flush();
    expect(m.wrapper.get(OPEN_SETTINGS).text()).toBe('Abrir los ajustes');
  });
});
