import type { Page } from '@playwright/test';
import { afterEach, describe, expect, it } from 'vitest';

import { asTheInstalledApp } from './installed-app';

type Bridged = { __TAURI__?: { core: { invoke: (command: string) => Promise<unknown> } } };

afterEach(() => {
  delete (window as Bridged).__TAURI__;
});

describe('asTheInstalledApp', () => {
  it("gives the page's next loads the app's bridge, which answers every command with nothing", async () => {
    const scripts: Array<() => unknown> = [];
    const page = { addInitScript: async (script: () => unknown) => void scripts.push(script) } as unknown as Page;

    await asTheInstalledApp(page);

    expect(scripts).toHaveLength(1);
    scripts[0]();
    await expect((window as Bridged).__TAURI__!.core.invoke('forget_hub')).resolves.toBeNull();
  });
});
