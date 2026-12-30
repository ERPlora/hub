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
const { app, router } = shellFakes();
document.body.innerHTML = `
  <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "es", "loginUrl": "/auth/login"}</script>
  <script id="session-me" type="application/json">${JSON.stringify(ME)}</script>
  <script id="hub-home" type="application/json">{"assistant_browser": true}</script>
  <div id="app"></div>`;
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');

it('knows the apps that are on and the language of the person', async () => {
  const client = vi.mocked(createLiveClient).mock.results[0].value as LiveClient;
  const { index, instructions } = await assistantConfig().browser!.context(client);
  expect(index.split('\n').map((line) => line.split(':')[0])).toEqual(['base', 'demo']);
  expect(instructions).toMatch(/Spanish\.$/);
});
