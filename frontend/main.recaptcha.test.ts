// A public page that sends with reCAPTCHA on (its `public-door` block names the site key): main.ts has the shell trust
// Google's two script origins, which the loader of `@erplora/ui/sdk` sets as a plain string.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...(await (await import('./__tests__/main-boot')).shellModule(importOriginal)),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));

import { createShell } from '@erplora/ui/shell';

import { shellFakes } from './__tests__/main-boot';

const ME = { user: null, permissions: [], menu: [], apps: [], language: 'es' };
const DOOR = {
  currency: 'EUR',
  currency_decimals: 2,
  recaptcha: { site_key: 'site-key', actions: { 'chat.public.send': 'chat_public_send' } },
};

// Imported with the file, out of any test's or hook's clock (main.chrome.test.ts says why).
const { app, router } = shellFakes();
document.body.innerHTML = `
  <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "es", "loginUrl": "/auth/login"}</script>
  <script id="session-me" type="application/json">${JSON.stringify(ME)}</script>
  <script id="public-door" type="application/json">${JSON.stringify(DOOR)}</script>
  <div id="app"></div>`;
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');

describe('main.ts — reCAPTCHA on a public page', () => {
  it('has the shell trust Google’s two script origins', () => {
    expect(vi.mocked(createShell).mock.calls[0][0].trustedScriptOrigins).toEqual([
      'https://www.google.com/recaptcha/',
      'https://www.gstatic.com/recaptcha/',
    ]);
  });
});
