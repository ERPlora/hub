// «Another device will be signed out» on the Access page (BASE-F57): before an entry takes the place of a device the
// plan covers, it names that device, who used it last and what it does for the apps («Prints on Bar»), with
// «Enter here» and «Cancel», and «Upgrade plan» only on the web, where the plan is sold.
import { ApiError } from '@erplora/ui/sdk';
import { applySurface } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { flush, mountBase } from '../__tests__/mount-base';
import type { HeldEntry } from '../lib/held-entry';
import EntryHoldDialog from './EntryHoldDialog.vue';

const inDoc = (testid: string) => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

const TABLET = { name: 'Bar tablet', agent: 'Chrome · Android', last_user: 'Ana', duties: ['Prints on Bar, Kitchen'] };
const LAPTOP = { name: '', agent: 'Firefox · Windows', last_user: '', duties: [] };
const HELD: HeldEntry = { held: true, covered: 1, devices: [TABLET], plan_url: 'https://erplora.example/store/plans' };

async function shown(props: Record<string, unknown>, locale: 'en' | 'es' = 'en') {
  const mounted = await mountBase(EntryHoldDialog, { props: { open: true, pending: false, error: null, ...props }, locale });
  await flush();
  return { ...mounted, dialog: inDoc('entry-hold')! };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('EntryHoldDialog', () => {
  it('names the device that would be signed out, who used it and what it prints, and says why', async () => {
    const { dialog } = await shown({ entry: HELD });
    expect(dialog.textContent).toContain('Another device will be signed out');
    expect(dialog.textContent).toContain('Your plan covers one device at a time.');
    expect(dialog.textContent).toContain('Bar tablet, last used by Ana · Prints on Bar, Kitchen');
    expect(inDoc('entry-hold-submit')?.textContent?.trim()).toBe('Enter here');
    expect(inDoc('entry-hold-cancel')?.textContent?.trim()).toBe('Cancel');
    expect(inDoc('entry-hold-upgrade')?.getAttribute('href')).toBe(HELD.plan_url);
  });

  it('a device without a name goes by its browser; several devices and a plan of more are counted', async () => {
    const { dialog } = await shown({ entry: { ...HELD, covered: 2, devices: [TABLET, LAPTOP] } });
    expect(dialog.textContent).toContain('2 devices will be signed out');
    expect(dialog.textContent).toContain('Your plan covers 2 devices at a time.');
    expect(dialog.textContent).toContain('Firefox · Windows');
  });

  it('while it reads which devices, it says so and waits', async () => {
    const { dialog } = await shown({ entry: null, pending: true });
    expect(dialog.textContent).toContain('Checking which devices are in use…');
    expect(inDoc('entry-hold-submit')?.hasAttribute('disabled')).toBe(true);
  });

  it('a refusal says the Hub’s sentence; a connection that failed, its own', async () => {
    const refusal = new ApiError(403, 'base.user_inactive', 'This account can no longer enter this business.');
    const { dialog, wrapper } = await shown({ entry: HELD, error: refusal });
    expect(dialog.textContent).toContain('This account can no longer enter this business.');
    await wrapper.setProps({ error: new TypeError('Failed to fetch') });
    await flush();
    expect(dialog.textContent).toContain('Could not reach the business. Check the connection and try again.');
  });

  it('«Enter here» and «Cancel» say what the person chose', async () => {
    const { wrapper } = await shown({ entry: HELD });
    inDoc('entry-hold-submit')!.click();
    await flush();
    expect(wrapper.emitted('confirm')).toHaveLength(1);
    inDoc('entry-hold-cancel')!.click();
    await flush();
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('«Upgrade plan» sells: never inside the installed app', async () => {
    applySurface('mobile');
    try {
      await shown({ entry: HELD });
      expect(inDoc('entry-hold-upgrade')).toBeNull();
    } finally {
      applySurface('web');
    }
  });

  it('speaks Spanish', async () => {
    const { dialog } = await shown({ entry: HELD }, 'es');
    expect(dialog.textContent).toContain('Se cerrará la sesión de otro dispositivo');
    expect(dialog.textContent).toContain('Tu plan cubre un dispositivo a la vez.');
    expect(inDoc('entry-hold-submit')?.textContent?.trim()).toBe('Entrar aquí');
  });
});
