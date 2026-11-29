// Whether this device lets the installed app notify, asked of Android through the app's own commands, and the two ways
// to turn it back on: asking Android again, or opening the app's page in the system settings (ERPlora/app HUB_APP-F08).
import { ANDROID_NOTIFICATIONS } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { installedApp, leaveInstalledApp } from '../__tests__/mount-base';
import { askForNotices, openAppSettings, readNotices } from './device-notice-permission';

const CHECK = 'plugin:erplora-android|check_permissions';
const REQUEST = 'plugin:erplora-android|request_permissions';
const SETTINGS = 'plugin:erplora-android|open_app_settings';

/** An Android 13 or later whose notices permission is `granted` until a request changes it. */
function android(granted: boolean, answers: Record<string, () => unknown> = {}) {
  const device = { granted };
  const invoke = installedApp('play', {
    [CHECK]: () => ({ [ANDROID_NOTIFICATIONS]: device.granted, 'android.permission.BLUETOOTH_CONNECT': true }),
    ...answers,
  });
  return { device, invoke };
}

afterEach(() => leaveInstalledApp());

describe('readNotices', () => {
  it('says on or off from what Android answers, without asking anything', async () => {
    const { device, invoke } = android(false);
    expect(await readNotices()).toBe('off');
    device.granted = true;
    expect(await readNotices()).toBe('on');
    expect(invoke.mock.calls.map(([command]) => command)).toEqual([CHECK, CHECK]);
  });

  it('is null where there is nothing to give: a browser, a computer, an Android below 13', async () => {
    expect(await readNotices()).toBeNull();
    installedApp('direct', { [CHECK]: () => Promise.reject('erplora-android.check_permissions not allowed. Command not found') });
    expect(await readNotices()).toBeNull();
    installedApp('play', { [CHECK]: () => ({ 'android.permission.BLUETOOTH_CONNECT': true }) });
    expect(await readNotices()).toBeNull();
  });

  it('is null when the app does not answer for this page yet', async () => {
    installedApp('play', { [CHECK]: () => Promise.reject('not_the_linked_hub') });
    expect(await readNotices()).toBeNull();
  });
});

describe('askForNotices', () => {
  it('asks Android for the notices only, and answers what Android says afterwards', async () => {
    const { device, invoke } = android(false, { [REQUEST]: () => void (device.granted = true) });
    expect(await askForNotices()).toBe('on');
    expect(invoke).toHaveBeenCalledWith(REQUEST, { permissions: [ANDROID_NOTIFICATIONS] });
  });

  it('a no, or an Android that no longer shows its dialog, leaves them off', async () => {
    android(false, { [REQUEST]: () => undefined });
    expect(await askForNotices()).toBe('off');
  });

  it('a request the app refuses still answers what Android says', async () => {
    android(false, { [REQUEST]: () => Promise.reject('request failed') });
    expect(await askForNotices()).toBe('off');
  });
});

describe('openAppSettings', () => {
  it('opens the app\'s own page in the system settings', async () => {
    const { invoke } = android(false, { [SETTINGS]: () => null });
    expect(await openAppSettings()).toBe(true);
    expect(invoke).toHaveBeenCalledWith(SETTINGS);
  });

  it('is false on a device without that page or an app older than the command, and in a browser', async () => {
    android(false, { [SETTINGS]: () => Promise.reject('app_settings_unavailable') });
    expect(await openAppSettings()).toBe(false);
    leaveInstalledApp();
    expect(await openAppSettings()).toBe(false);
  });
});
