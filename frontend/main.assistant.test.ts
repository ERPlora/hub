// The assistant of the browser reads the session main.ts keeps, so what it may call follows the apps that are on.
import { expect, it, vi } from 'vitest';

// The real shell but its boot (`createShell`).
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...(await (await import('./__tests__/main-boot')).shellModule(importOriginal)),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));

import { assistantConfig } from '@erplora/ui/components';
import { createShell } from '@erplora/ui/shell';
import { createLiveClient, type LiveClient } from '@erplora/ui/sdk';

import { shellFakes } from './__tests__/main-boot';

const ME = { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [{ label: 'demo', state: 'on' }], language: 'es' };

// Imported with the file, out of any test's or hook's clock (main.chrome.test.ts says why).
const { app, router: fake } = shellFakes();
const router = { ...fake, currentRoute: { value: { path: '/', fullPath: '/', meta: {} } }, resolve: (path: string) => ({ path, fullPath: path, matched: [] }) };
document.body.innerHTML = `
  <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "es", "loginUrl": "/auth/login"}</script>
  <script id="session-me" type="application/json">${JSON.stringify(ME)}</script>
  <script id="hub-home" type="application/json">{"assistant_browser": true}</script>
  <div id="app"></div>`;
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');

const client = vi.mocked(createLiveClient).mock.results[0].value as LiveClient;

it('knows the apps that are on and the language of the person', async () => {
  const answers: Record<string, unknown> = {
    'base.operation.index': { index: 'demo: item(list)' },
    'base.app.list': { apps: [{ id: 'demo', name: 'Demo', summary: 'Para probar.', state: 'on' }, { id: 'sale', name: 'Ventas', summary: 'Cobra.', state: 'off' }] },
  };
  const call = async (operation: string) => answers[operation];
  const { index, instructions } = await assistantConfig().browser!.context({ ...client, api: { call } } as unknown as LiveClient);
  expect(index).toMatch(/^demo: item\(list\)$/m);
  // The session has Demo on, and the business has Sales off.
  expect(index).toContain('demo — Demo: Para probar.');
  expect(index).not.toContain('Ventas');
  expect(instructions).toMatch(/Spanish\.$/);
});

it('works on the screens of the app with its router', async () => {
  const read = assistantConfig().browser!.tools(client).find(({ name }) => name === 'screen_read')!;
  await expect(read.run({ route: '/nowhere' }, new AbortController().signal, {} as never)).rejects.toThrow('No screen of the app is at «/nowhere».');
});
