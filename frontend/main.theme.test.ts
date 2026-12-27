// The user menu's «Theme» is the person's (BASE-F64): once the Hub is mounted, a mode chosen there is kept in their
// profile by the operation «My profile» keeps it with.
import { afterAll, describe, expect, it, vi } from 'vitest';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...(await (await import('./__tests__/main-boot')).shellModule(importOriginal)),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));

import { chooseThemeMode, createShell, setThemePersister } from '@erplora/ui/shell';
import { createLiveClient } from '@erplora/ui/sdk';

import { embedPage, shellFakes } from './__tests__/main-boot';

// Imported with the file, out of any test's or hook's clock (main.chrome.test.ts says why).
const { app, router } = shellFakes();
embedPage();
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');

describe('main.ts — the user menu’s theme', () => {
  afterAll(() => setThemePersister(undefined));

  it('keeps the mode chosen in the user menu in the person’s profile, as «My profile» keeps it', async () => {
    await vi.waitFor(() => expect(app.mount).toHaveBeenCalled());
    const client = vi.mocked(createLiveClient).mock.results[0].value as { api: { call: ReturnType<typeof vi.fn> } };
    client.api.call.mockResolvedValue({ language: '', theme_mode: 'dark', palette: '' });

    chooseThemeMode('dark');

    expect(client.api.call).toHaveBeenCalledWith('base.profile.preferences_set', { theme_mode: 'dark' });
  });
});
