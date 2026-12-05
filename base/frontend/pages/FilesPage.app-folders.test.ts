import { describe, expect, it, vi } from 'vitest';

import { byTestid, file, freshEachTest, listing, open } from '../__tests__/files-page';
import { fetchFile } from '@erplora/ui/sdk';
import { flush } from '../__tests__/mount-base';

vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/files-page-spies')).componentsWithSpies(original));
vi.mock('@erplora/ui/sdk', async (original) => (await import('../__tests__/files-page-spies')).sdkWithFetchSpy(original));
vi.mock('../lib/download', async () => (await import('../__tests__/files-page-spies')).downloadWithSaveSpy());
vi.mock('@ionic/vue', async (original) => (await import('../__tests__/files-page-spies')).ionicWithWindowStubs(original));

freshEachTest();

const APPS = [{ app: 'expense', name: 'Expenses' }];
const APP_FILE = file('2026/invoices/e1.pdf', {
  opens: '/expense/expenses/e1',
  read: { operation: 'expense.expense.file', params: { id: 'e1' } },
});

describe('FilesPage app folders', () => {
  it('lists app folders beside the business files and opens one read-only', async () => {
    const m = await open({}, listing({ app_folders: APPS }));
    const folder = m.wrapper.get('[data-testid="files-app-expense"]');
    expect(folder.text()).toBe('Expenses');
    await folder.trigger('click');
    await m.reopen();
    expect(m.params('base.file.list')).toContainEqual({ folder: '', shown_by: 'expense' });
    await m.result(m.net.lastStream(), 'base.file.list', listing({
      app: 'expense', app_folders: APPS, can: { upload: false, delete: false },
      folders: [{ path: '2026', name: '2026', children: [] }], files: [],
    }));
    expect(m.wrapper.find('[data-testid="files-upload"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="files-new-folder"]').exists()).toBe(false);
  });

  it('opens the record named by opens instead of treating the file as a base file', async () => {
    const m = await open({ path: '/files?shown_by=expense&folder=2026%2Finvoices' }, listing({
      app: 'expense', folder: '2026/invoices', app_folders: APPS, can: { upload: false, delete: false },
      folders: [], files: [APP_FILE],
    }));
    await m.wrapper.get('[data-item="2026/invoices/e1.pdf"] [data-testid="files-item-main"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/expense/expenses/e1');
    expect(m.wrapper.find('[data-testid="files-action-rename"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="files-action-delete"]').exists()).toBe(false);
  });

  it('downloads with the app read operation and params', async () => {
    const m = await open({ path: '/files?shown_by=expense&folder=2026%2Finvoices' }, listing({
      app: 'expense', folder: '2026/invoices', app_folders: APPS, can: { upload: false, delete: false },
      folders: [], files: [APP_FILE],
    }));
    vi.mocked(fetchFile).mockResolvedValue({ blob: new Blob(['pdf']), name: 'e1.pdf' });
    await m.wrapper.get('[data-item="2026/invoices/e1.pdf"] [data-testid="files-item-actions"]').trigger('click');
    await flush();
    byTestid('files-action-download')?.click();
    await flush();
    expect(vi.mocked(fetchFile)).toHaveBeenCalledWith('/api/expense/expenses/file?id=e1', 'application/pdf');
  });
});
