// What main.ts hands every list's table through the shell's chrome: «Download», which asks the server for the whole
// list (`base.list.export`) with the boot's live client and saves the file, and the pieces the apps put on the toolbar
// (`hub-home.table_tools`), those of the apps on for whoever holds their permission («Analyze» of Reports).
import type { DataTableExportRequest } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

// The real shell but its boot (`createShell`): the download saves the file with it.
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...(await (await import('./__tests__/main-boot')).shellModule(importOriginal)),
}));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));

import { createShell } from '@erplora/ui/shell';
import { createLiveClient } from '@erplora/ui/sdk';

import { browserDownloads } from '../base/frontend/__tests__/app-download';
import { shellFakes } from './__tests__/main-boot';

const ME = {
  user: { id: 'u1', label: 'Ana' },
  permissions: ['reports.manage'],
  menu: [],
  apps: [{ label: 'reports', state: 'on' }],
  language: 'es',
};
const HOME = { name: 'Bar', plan_url: '', account_url: '', table_tools: [{ app: 'reports', component: 'AnalyzeButton', permission: 'reports.manage' }] };

// Imported with the file, out of any test's or hook's clock (main.chrome.test.ts says why).
const { app, router } = shellFakes();
document.body.innerHTML = `
  <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "es", "loginUrl": "/auth/login"}</script>
  <script id="session-me" type="application/json">${JSON.stringify(ME)}</script>
  <script id="hub-home" type="application/json">${JSON.stringify(HOME)}</script>
  <div id="app"></div>`;
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
await import('./main');
const chrome = vi.mocked(createShell).mock.calls[0][0].chrome!;
const client = vi.mocked(createLiveClient).mock.results[0].value as { api: { call: ReturnType<typeof vi.fn> } };

describe('main.ts — the tools of every list', () => {
  it('mounts on every list the pieces of the apps on for whoever holds their permission: «Analyze» of Reports', async () => {
    const pieces = chrome.tableTools!();
    expect(pieces).toHaveLength(1);
    const loaded = await (pieces[0] as unknown as { __asyncLoader: () => Promise<{ __name?: string }> }).__asyncLoader();
    expect(loaded.__name).toBe('AnalyzeButton');
  });

  it('downloads a list with the server’s file, through the boot’s live client', async () => {
    const file = { filename: 'Gastos-2026-12-08.csv', content_type: 'text/csv', rows: 1, content_base64: btoa('a,b') };
    client.api.call.mockResolvedValue(file);
    const saved = browserDownloads();
    const request: DataTableExportRequest = {
      operation: 'expense.expense.list',
      params: {},
      format: 'csv',
      title: 'Gastos',
      columns: [{ key: 'number', label: 'Número' }],
      filterColumns: [],
      filters: {},
    };
    await chrome.exportList!(request);
    expect(client.api.call).toHaveBeenCalledWith('base.list.export', expect.objectContaining({ operation: 'expense.expense.list', format: 'csv' }));
    expect(saved.map((download) => download.name)).toEqual(['Gastos-2026-12-08.csv']);
  });
});
