// «Manage on erplora.com» (BASE-F11) is offered in every copy of the Hub but the Google Play one: a
// browser at once; the installed app once it says where its binary came from (`device_context`).
import { afterEach, describe, expect, it, vi } from 'vitest';

import { flush, installedApp, leaveInstalledApp } from '../__tests__/mount-base';
import { managementOffered } from './management';

afterEach(() => {
  leaveInstalledApp();
  vi.restoreAllMocks();
});

describe('managementOffered', () => {
  it('in a browser, at once', () => {
    expect(managementOffered().value).toBe(true);
  });

  it.each([
    ['direct', true],
    ['msstore', true],
    ['play', false],
  ])('in the installed app from %s: %s, once the app has said so', async (distribution, offered) => {
    installedApp(distribution);
    const shown = managementOffered();
    // Not while the app has not answered: a Play copy never shows it for a frame.
    expect(shown.value).toBe(false);
    await flush();
    expect(shown.value).toBe(offered);
  });

  it('while the app cannot say, it is not offered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    installedApp('direct', {
      device_context: () => {
        throw new Error('ipc_down');
      },
    });
    const shown = managementOffered();
    await flush();
    expect(shown.value).toBe(false);
  });
});
