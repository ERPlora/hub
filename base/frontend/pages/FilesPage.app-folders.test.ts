import { describe, expect, it, vi } from 'vitest';

import { byTestid, file, freshEachTest, listing, menu, open } from '../__tests__/files-page';
import { fetchFile } from '@erplora/ui/sdk';
import { flush } from '../__tests__/mount-base';
import FilePreview from '../components/FilePreview.vue';

vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/files-page-spies')).componentsWithSpies(original));
vi.mock('@erplora/ui/sdk', async (original) => (await import('../__tests__/files-page-spies')).sdkWithFetchSpy(original));
vi.mock('../lib/download', async () => (await import('../__tests__/files-page-spies')).downloadWithSaveSpy());
vi.mock('@ionic/vue', async (original) => (await import('../__tests__/files-page-spies')).ionicWithWindowStubs(original));

freshEachTest();

const APPS = [{ app: 'expense', name: 'Expenses', opens: 'Open the expense' }];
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
    const nested = m.wrapper.get('[data-testid="files-app-expense"] + ul');
    expect(nested.classes()).toContain('file-tree-children');
    expect(nested.get('[data-folder="2026"]').text()).toBe('2026');
  });

  it('shows the app above its translated year and kind in the selector and breadcrumbs', async () => {
    const m = await open({ path: '/files?shown_by=expense&folder=2026%2Finvoices', locale: 'es' }, listing({
      app: 'expense', folder: '2026/invoices', app_folders: [{ app: 'expense', name: 'Gastos', opens: 'Abrir el gasto' }],
      can: { upload: false, delete: false },
      crumbs: [{ path: '2026', name: '2026' }, { path: '2026/invoices', name: 'Facturas recibidas' }],
      folders: [{ path: '2026', name: '2026', children: [{ path: '2026/invoices', name: 'invoices', children: [] }] }],
      files: [],
    }));
    const select = m.wrapper.get('[data-testid="files-folder-select"] ion-select');
    expect((select.element as HTMLElement & { selectedText?: string }).selectedText).toBe('Facturas recibidas');
    expect(m.wrapper.get('.files-crumbs').text()).toBe('ArchivosGastos2026Facturas recibidas');
    expect(m.wrapper.get('[data-crumb="app:expense"]').text()).toBe('Gastos');
  });

  const inInvoices = () =>
    open({ path: '/files?shown_by=expense&folder=2026%2Finvoices' }, listing({
      app: 'expense', folder: '2026/invoices', app_folders: APPS, can: { upload: false, delete: false },
      folders: [], files: [APP_FILE],
    }));

  it('opens the document in the viewer, from its tile and from its menu, without leaving Files', async () => {
    const m = await inInvoices();
    const viewer = () => m.wrapper.findComponent(FilePreview);
    await m.wrapper.get('[data-item="2026/invoices/e1.pdf"] [data-testid="files-item-main"]').trigger('click');
    await flush();
    expect(viewer().props()).toMatchObject({ open: true, file: APP_FILE });
    viewer().vm.$emit('close');
    await flush();
    expect(viewer().props('open')).toBe(false);
    await menu(m, '2026/invoices/e1.pdf', 'open');
    expect(viewer().props()).toMatchObject({ open: true, file: APP_FILE });
    expect(m.router.currentRoute.value.path).toBe('/files');
  });

  it('goes to the record from the menu, in the words of its app, and offers no change', async () => {
    const m = await inInvoices();
    await m.wrapper.get('[data-item="2026/invoices/e1.pdf"] [data-testid="files-item-actions"]').trigger('click');
    await flush();
    const offered = [...document.querySelectorAll<HTMLElement>('[data-testid^="files-action-"]')];
    expect(offered.map((action) => action.textContent?.trim())).toEqual(['Open', 'Download', 'Open the expense']);
    byTestid('files-action-record')?.click();
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/expense/expenses/e1');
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
