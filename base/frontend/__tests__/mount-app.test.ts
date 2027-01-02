import { describe, expect, it } from 'vitest';

import { appMount, signedIn } from './mount-app';
import { memoryRouter } from './mount-in-shell';

describe('signedIn', () => {
  it('signs Ana in with the permissions, in English, with the entries of the app’s menu they open', () => {
    expect(signedIn('tax', ['tax.view', 'tax.manage'])).toEqual({
      user: { id: 'u1', label: 'Ana' },
      permissions: ['tax.view', 'tax.manage'],
      menu: [expect.objectContaining({ id: 'tax', items: expect.arrayContaining([expect.objectContaining({ path: '/tax/rules' })]) })],
      apps: [],
      language: 'en',
    });
  });
});

const Probe = { template: '<p data-testid="probe">{{ $route.path }} {{ $t(\'probe.word\') }}</p>' };

describe('appMount', () => {
  const rules = { path: '/tax/rules', session: signedIn('tax', ['tax.view']), messages: { en: { probe: { word: 'Rules' } }, es: { probe: { word: 'Reglas' } } } };
  const mount = appMount(rules);

  it('mounts on the app’s path, with its words', async () => {
    const screen = await mount(Probe);
    expect(screen.find('probe').text()).toBe('/tax/rules Rules');
  });

  it('lets a test choose its path, its language and its own router', async () => {
    const router = memoryRouter();
    const screen = await mount(Probe, { path: '/tax/aliases', locale: 'es', router });
    expect(screen.find('probe').text()).toBe('/tax/aliases Reglas');
    expect(screen.router).toBe(router);
  });

  it('mounts on the router the app sets when the test brings none', async () => {
    const router = memoryRouter();
    const screen = await appMount({ ...rules, router })(Probe);
    expect(screen.router).toBe(router);
  });
});
