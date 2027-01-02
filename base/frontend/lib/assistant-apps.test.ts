// The apps of the business, in lines of the index of the assistant of the browser: which ones are on or off, from the
// session, and the ones on its role does not see; their names and what each one is for, from the Apps screen's read,
// asked once.
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OWNER } from '../__tests__/mount-base';
import { appsTold } from './assistant-apps';

const call = vi.fn();
const client = { api: { call } } as unknown as LiveClient;
const AGENT = 'Trabaja para tu negocio cuando no hay nadie: contesta, reserva y hace lo que automatizaste.';
const LIST = {
  apps: [
    { id: 'reservation', name: 'Reservas', summary: 'Mesas y reservas.', state: 'off' },
    { id: 'kitchen', name: 'Cocina', summary: 'Comandas en cocina.', state: 'blocked' },
    { id: 'sale', name: 'Ventas', summary: 'Cobra en el TPV.', state: 'on' },
    { id: 'agent', name: 'Agente', summary: AGENT, state: 'on' },
  ],
};
const me = (apps: SessionMe['apps'], language = 'es'): SessionMe => ({ ...OWNER, language, menu: [], apps });
const SOME_OFF = me([
  { label: 'sale', state: 'on' },
  { label: 'reservation', state: 'off' },
  { label: 'kitchen', state: 'off' },
  { label: 'stock', state: 'activating' },
]);
const ALL_ON = me([
  { label: 'sale', state: 'on' },
  { label: 'agent', state: 'on' },
]);

beforeEach(() => {
  call.mockReset();
  call.mockResolvedValue(LIST);
});

describe('the lines of the apps that are on', () => {
  it('names each app the session says is on by its id, its name and what it is for', async () => {
    expect(await appsTold()(client, ALL_ON)).toBe(
      `Apps on, by id — the name the person calls each one: what it is for\nsale — Ventas: Cobra en el TPV.\nagent — Agente: ${AGENT}`,
    );
    expect(call).toHaveBeenCalledExactlyOnceWith('base.app.list', {});
  });

  it('names too the apps on that the role of the person does not see, after the ones it sees', async () => {
    const employee = me([{ label: 'sale', state: 'on' }]);
    expect(await appsTold()(client, employee)).toBe(
      `Apps on, by id — the name the person calls each one: what it is for\nsale — Ventas: Cobra en el TPV.\nagent — Agente: ${AGENT}`,
    );
  });

  it('go before the line of the apps that are off', async () => {
    expect(await appsTold()(client, SOME_OFF)).toBe(
      `Apps on, by id — the name the person calls each one: what it is for\nsale — Ventas: Cobra en el TPV.\nagent — Agente: ${AGENT}\n\nApps off: Reservas (reservation), Cocina (kitchen)`,
    );
  });

  it('leave out an app whose name could not be read: its operations already say its id', async () => {
    call.mockRejectedValue(new Error('offline'));
    expect(await appsTold()(client, ALL_ON)).toBe('');
  });
});

describe('the line of the apps that are off', () => {
  it('names each app the session says is off by its name and its id', async () => {
    const told = await appsTold()(client, me([{ label: 'reservation', state: 'off' }, { label: 'kitchen', state: 'off' }]));
    expect(told.split('\n\n').at(-1)).toBe('Apps off: Reservas (reservation), Cocina (kitchen)');
    expect(call).toHaveBeenCalledExactlyOnceWith('base.app.list', {});
  });

  it('names an app by its id alone when its name could not be read', async () => {
    call.mockRejectedValue(new Error('offline'));
    expect(await appsTold()(client, SOME_OFF)).toBe('Apps off: reservation, kitchen');
  });
});

describe('the read of the Apps screen', () => {
  it('is not done, and nothing is said, without apps on or off', async () => {
    expect(await appsTold()(client, me([{ label: 'stock', state: 'activating' }]))).toBe('');
    expect(await appsTold()(client, undefined)).toBe('');
    expect(call).not.toHaveBeenCalled();
  });

  it('is done once, again only in another language', async () => {
    const lines = appsTold();
    await lines(client, SOME_OFF);
    expect((await lines(client, me([{ label: 'sale', state: 'off' }]))).split('\n\n').at(-1)).toBe('Apps off: Ventas (sale)');
    expect(call).toHaveBeenCalledTimes(1);
    await lines(client, { ...SOME_OFF, language: 'en' });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('is done again on the next message after it failed', async () => {
    const lines = appsTold();
    call.mockRejectedValueOnce(new Error('offline'));
    await lines(client, ALL_ON);
    expect(await lines(client, ALL_ON)).toContain('\nagent — Agente: ');
    expect(call).toHaveBeenCalledTimes(2);
  });
});
