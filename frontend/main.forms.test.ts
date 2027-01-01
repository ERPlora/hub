// The Hub reads the form of an operation from its own API (`base.operation.form`), with the page's client.
import { expect, it, vi } from 'vitest';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...(await (await import('./__tests__/main-boot')).shellModule(importOriginal)),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));
vi.mock('@erplora/ui/components', async (importOriginal) => {
  const real = (await importOriginal()) as typeof import('@erplora/ui/components');
  return { ...real, configureOperationForms: vi.fn(real.configureOperationForms) };
});

import { configureOperationForms } from '@erplora/ui/components';
import { createShell } from '@erplora/ui/shell';
import type { LiveClient } from '@erplora/ui/sdk';

import { shellFakes } from './__tests__/main-boot';

const ME = { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [], language: 'es' };

// Imported with the file, out of any test's or hook's clock (main.chrome.test.ts says why).
const { app, router } = shellFakes();
document.body.innerHTML = `
  <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "es", "loginUrl": "/auth/login"}</script>
  <script id="session-me" type="application/json">${JSON.stringify(ME)}</script>
  <div id="app"></div>`;
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');

it('reads the form of an operation from base.operation.form', async () => {
  const form = { operation: 'tax.category.create', fields: [] };
  const call = vi.fn(async () => form);
  const client = { api: { call } } as unknown as LiveClient;
  const config = vi.mocked(configureOperationForms).mock.calls.at(-1)?.[0];

  await expect(config?.load(client, 'tax.category.create', 'es')).resolves.toBe(form);
  expect(call).toHaveBeenCalledWith('base.operation.form', { operation: 'tax.category.create' });
});
