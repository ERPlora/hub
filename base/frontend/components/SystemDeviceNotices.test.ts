// «Notices on this device» in System › «Usage and plan» (BASE-F133, ERPlora/app HUB_APP-F08): after a «Not now» to the
// first question, the installed app on Android says the notices are off and turns them back on, asking Android again
// or opening the app's page in the system settings. A browser or a computer has nothing to turn on and paints nothing.
import { ANDROID_NOTIFICATIONS } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { flush, installedApp, leaveInstalledApp, mountBase } from '../__tests__/mount-base';
import { noticesTurnedOn } from '../lib/device-notice-permission';
import SystemDeviceNotices from './SystemDeviceNotices.vue';

const CHECK = 'plugin:erplora-android|check_permissions';
const REQUEST = 'plugin:erplora-android|request_permissions';
const SETTINGS = 'plugin:erplora-android|open_app_settings';

const CARD = '[data-testid="system-device-notices"]';
const STATE = '[data-testid="system-device-notices-state"]';
const TURN_ON = '[data-testid="system-device-notices-turn-on"]';
const OPEN_SETTINGS = '[data-testid="system-device-notices-open-settings"]';
const STILL_OFF = '[data-testid="system-device-notices-still-off"]';
const NO_SETTINGS = '[data-testid="system-device-notices-no-settings"]';

/** An Android 13 or later whose notices are `granted` until something changes them. */
function android(granted: boolean, answers: Record<string, () => unknown> = {}) {
  const device = { granted };
  const invoke = installedApp('play', { [CHECK]: () => ({ [ANDROID_NOTIFICATIONS]: device.granted }), ...answers });
  return { device, invoke };
}

async function mounted(locale: 'en' | 'es' = 'en') {
  const m = await mountBase(SystemDeviceNotices, { locale });
  await flush();
  return m;
}

type Mounted = Awaited<ReturnType<typeof mounted>>;

async function press(m: Mounted, selector: string): Promise<void> {
  await m.wrapper.get(selector).trigger('click');
  await flush();
}

const commands = (invoke: ReturnType<typeof installedApp>) => invoke.mock.calls.map(([command]) => command);
const disabled = (m: Mounted, selector: string) => (m.wrapper.get(selector).element as HTMLElement & { disabled: boolean }).disabled;

afterEach(() => {
  leaveInstalledApp();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('SystemDeviceNotices', () => {
  it('paints nothing in a browser, nor on a computer or an Android with nothing to turn on', async () => {
    expect((await mounted()).wrapper.find(CARD).exists()).toBe(false);
    installedApp('direct', { [CHECK]: () => Promise.reject('erplora-android.check_permissions not allowed. Command not found') });
    expect((await mounted()).wrapper.find(CARD).exists()).toBe(false);
    installedApp('play', { [CHECK]: () => ({}) });
    expect((await mounted()).wrapper.find(CARD).exists()).toBe(false);
  });

  it('with the notices off, says so and offers to turn them on, in Spanish', async () => {
    const { invoke } = android(false);
    const m = await mounted('es');

    expect(m.wrapper.get('h2').text()).toBe('Avisos en este dispositivo');
    expect(m.wrapper.get(STATE).text()).toContain('Los avisos están desactivados');
    expect(m.wrapper.get(TURN_ON).text()).toBe('Activar los avisos');
    expect(m.wrapper.find(OPEN_SETTINGS).exists()).toBe(false);
    expect(commands(invoke)).toEqual([CHECK]);
  });

  it('«Turn on notices» asks Android again and, allowed, says they are on', async () => {
    const { device, invoke } = android(false, { [REQUEST]: () => void (device.granted = true) });
    const before = noticesTurnedOn.value;
    const m = await mounted();

    await press(m, TURN_ON);

    expect(invoke).toHaveBeenCalledWith(REQUEST, { permissions: [ANDROID_NOTIFICATIONS] });
    expect(m.wrapper.get(STATE).text()).toContain('Notices are on');
    expect(m.wrapper.find(TURN_ON).exists()).toBe(false);
    expect(noticesTurnedOn.value).toBe(before + 1);
  });

  it('while Android is asked the button waits, and a second tap asks nothing more', async () => {
    let answer: () => void = () => {};
    const { invoke } = android(false, { [REQUEST]: () => new Promise<void>((resolve) => (answer = resolve)) });
    const m = await mounted();

    await press(m, TURN_ON);
    expect(disabled(m, TURN_ON)).toBe(true);
    expect(m.wrapper.find('[data-testid="system-device-notices-pending"]').exists()).toBe(true);
    await press(m, TURN_ON);
    answer();
    await flush();

    expect(commands(invoke).filter((command) => command === REQUEST)).toHaveLength(1);
  });

  it('when Android does not turn them on, offers the app\'s page in the system settings and opens it', async () => {
    const { invoke } = android(false, { [REQUEST]: () => undefined, [SETTINGS]: () => null });
    const m = await mounted('es');

    await press(m, TURN_ON);
    expect(m.wrapper.get(STILL_OFF).text()).toBe(
      'Siguen desactivados. Actívalos en la página de ERPlora de los ajustes de tu dispositivo.',
    );
    expect(m.wrapper.find(TURN_ON).exists()).toBe(false);
    expect(m.wrapper.get(OPEN_SETTINGS).text()).toBe('Abrir los ajustes');

    await press(m, OPEN_SETTINGS);
    expect(invoke).toHaveBeenCalledWith(SETTINGS);
    expect(m.wrapper.find(NO_SETTINGS).exists()).toBe(false);
  });

  it('back from the system settings with the notices on, says they are on', async () => {
    const { device } = android(false, { [REQUEST]: () => undefined, [SETTINGS]: () => null });
    const before = noticesTurnedOn.value;
    const m = await mounted();
    await press(m, TURN_ON);
    await press(m, OPEN_SETTINGS);

    device.granted = true;
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();

    expect(m.wrapper.get(STATE).text()).toContain('Notices are on');
    expect(m.wrapper.find(OPEN_SETTINGS).exists()).toBe(false);
    expect(noticesTurnedOn.value).toBe(before + 1);
  });

  it('a device without that page, or an app older than the command, says where to go instead', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    android(false, { [REQUEST]: () => undefined, [SETTINGS]: () => Promise.reject('app_settings_unavailable') });
    const m = await mounted('es');
    await press(m, TURN_ON);
    await press(m, OPEN_SETTINGS);

    expect(m.wrapper.get(NO_SETTINGS).text()).toBe(
      'No hemos podido abrir los ajustes. Abre los ajustes de tu dispositivo, busca ERPlora y activa sus notificaciones.',
    );
  });

  it('a reading that does not answer on coming back keeps what the card says', async () => {
    const { invoke } = android(false);
    const m = await mounted();
    invoke.mockImplementation(async () => Promise.reject('not_the_linked_hub'));

    document.dispatchEvent(new Event('visibilitychange'));
    await flush();

    expect(m.wrapper.get(STATE).text()).toContain('Notices are off');
    expect(m.wrapper.find(TURN_ON).exists()).toBe(true);
  });

  it('with the notices on, says so with nothing to do', async () => {
    android(true);
    const m = await mounted('es');

    expect(m.wrapper.get(STATE).text()).toContain('Los avisos están activados');
    expect(m.wrapper.find(TURN_ON).exists()).toBe(false);
    expect(m.wrapper.find(OPEN_SETTINGS).exists()).toBe(false);
  });
});
