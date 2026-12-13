// Any screen but a public page that sends with reCAPTCHA on (no `public-door` block naming a site key): the shell
// trusts no script origin of Google's.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...(await (await import('./__tests__/main-boot')).shellModule(importOriginal)),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));

import { createShell } from '@erplora/ui/shell';

import { shellFakes } from './__tests__/main-boot';

const ME = { user: null, permissions: [], menu: [], apps: [], language: 'es' };

// Imported with the file, out of any test's or hook's clock (main.chrome.test.ts says why).
const { app, router } = shellFakes();
document.body.innerHTML = `
  <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "es", "loginUrl": "/auth/login"}</script>
  <script id="session-me" type="application/json">${JSON.stringify(ME)}</script>
  <script id="public-door" type="application/json">{"currency": "EUR", "currency_decimals": 2}</script>
  <div id="app"></div>`;
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');

describe('main.ts — reCAPTCHA off, or a page that only reads', () => {
  it('has the shell trust no script origin of Google’s', () => {
    expect(vi.mocked(createShell).mock.calls[0][0].trustedScriptOrigins).toEqual([]);
  });
});
