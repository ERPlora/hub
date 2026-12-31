// The apps the business has that are off, in a line of the index of the assistant of the browser: which ones, from the
// session; their names, from the Apps screen's read, asked once.
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OWNER } from '../__tests__/mount-base';
import { appsOff } from './assistant-apps-off';

const call = vi.fn();
const client = { api: { call } } as unknown as LiveClient;
const LIST = {
  apps: [
    { id: 'reservation', name: 'Reservas', state: 'off' },
    { id: 'kitchen', name: 'Cocina', state: 'blocked' },
    { id: 'sale', name: 'Ventas', state: 'on' },
  ],
};
const me = (apps: SessionMe['apps'], language = 'es'): SessionMe => ({ ...OWNER, language, menu: [], apps });
const SOME_OFF = me([
  { label: 'sale', state: 'on' },
  { label: 'reservation', state: 'off' },
  { label: 'kitchen', state: 'off' },
  { label: 'stock', state: 'activating' },
]);

beforeEach(() => {
  call.mockReset();
  call.mockResolvedValue(LIST);
});

describe('the line of the apps that are off', () => {
  it('names each app the session says is off by its name and its id', async () => {
    expect(await appsOff()(client, SOME_OFF)).toBe('Apps off: Reservas (reservation), Cocina (kitchen)');
    expect(call).toHaveBeenCalledExactlyOnceWith('base.app.list', {});
  });

  it('is not there, and nothing is read, when every app is on', async () => {
    expect(await appsOff()(client, me([{ label: 'sale', state: 'on' }]))).toBe('');
    expect(await appsOff()(client, undefined)).toBe('');
    expect(call).not.toHaveBeenCalled();
  });

  it('reads the names of every app once, again only in another language', async () => {
    const line = appsOff();
    await line(client, SOME_OFF);
    expect(await line(client, me([{ label: 'sale', state: 'off' }]))).toBe('Apps off: Ventas (sale)');
    expect(call).toHaveBeenCalledTimes(1);
    await line(client, { ...SOME_OFF, language: 'en' });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('names an app by its id alone when its name could not be read', async () => {
    call.mockRejectedValue(new Error('offline'));
    expect(await appsOff()(client, SOME_OFF)).toBe('Apps off: reservation, kitchen');
  });
});
