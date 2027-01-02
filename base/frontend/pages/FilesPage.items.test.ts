// Files (BASE-F74, BASE-F75, BASE-F76): what a file or a folder's menu does — open, download, rename, move (also by
// dragging) and delete.
import { fetchFile } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { byTestid, file, freshEachTest, input, listing, menu, open, posted, reply } from '../__tests__/files-page';
import { mocks } from '../__tests__/files-page-spies';
import { flush } from '../__tests__/mount-base';
import type { FileItemOut } from '../../../frontend/generated/operation-types/base';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/files-page-spies')).componentsWithSpies(importOriginal));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('../__tests__/files-page-spies')).sdkWithFetchSpy(importOriginal));
vi.mock('../lib/download', async () => (await import('../__tests__/files-page-spies')).downloadWithSaveSpy());
vi.mock('@ionic/vue', async (importOriginal) => (await import('../__tests__/files-page-spies')).ionicWithWindowStubs(importOriginal));

freshEachTest();

const EXISTS = 'There is already a file or folder with that name here.';
const said = (testid: string) => (byTestid(testid) as (HTMLElement & { errorText?: string }) | null)?.errorText;
/** The Hub's answer to a name another file has, about the datum `field` of what was asked. */
const taken = (field: string) => reply(409, { error: { code: 'base.file_exists', message: EXISTS, fields: { [field]: EXISTS } } });

describe('FilesPage · open and download', () => {
  it('«Open» shows the file in the preview', async () => {
    const m = await open();
    await menu(m, 'marzo.pdf', 'open');
    const preview = m.wrapper.findComponent({ name: 'FilePreview' });
    expect(preview.props('open')).toBe(true);
    expect((preview.props('file') as FileItemOut).path).toBe('marzo.pdf');
  });

  it('a tap on a file opens it too', async () => {
    const m = await open();
    await m.wrapper.find('[data-item="foto.png"] [data-testid="files-item-main"]').trigger('click');
    expect((m.wrapper.findComponent({ name: 'FilePreview' }).props('file') as FileItemOut).path).toBe('foto.png');
  });

  it('«Download» asks the hub for the file and saves it with its name', async () => {
    const blob = new Blob(['%PDF']);
    vi.mocked(fetchFile).mockResolvedValue({ blob, name: 'marzo.pdf' });
    const m = await open();
    await menu(m, 'marzo.pdf', 'download');
    await flush();
    expect(fetchFile).toHaveBeenCalledWith('/api/files/raw?path=marzo.pdf', 'application/pdf');
    expect(mocks.saveFile).toHaveBeenCalledWith('marzo.pdf', blob, expect.any(Function));
    const t = (mocks.saveFile.mock.calls[0] as unknown[])[2] as (key: string, values: object) => string;
    expect(t('base.download.savedTo', { path: 'Download/x' })).toBe('Saved to Download/x');
  });

  it('a download that fails says so, with why', async () => {
    vi.mocked(fetchFile).mockRejectedValue(Object.assign(new Error('x'), { code: 'base.file_missing' }));
    const m = await open();
    await menu(m, 'marzo.pdf', 'download');
    await flush();
    expect(toastError).toHaveBeenCalledWith(
      'Could not download “marzo.pdf”: That file or folder no longer exists. Refresh the list.',
    );
  });
});

describe('FilesPage · a «⋮» only where it has something to offer', () => {
  const NOTHING = { upload: false, delete: false };
  const IN_INVOICES = { path: '/files?folder=Facturas' };
  const actionsOf = (m: Awaited<ReturnType<typeof open>>) =>
    m.wrapper.findAll('[data-testid="files-item-actions"]').map((button) => button.element.closest('[data-item]')?.getAttribute('data-item'));
  const offered = () => [...document.querySelectorAll<HTMLElement>('[data-testid^="files-action-"]')].map((item) => item.dataset.testid);

  it.each(['files-view-grid', 'files-view-list'])('who can only look gets it on the files, never on a folder (%s)', async (view) => {
    const m = await open({}, listing({ can: NOTHING }));
    await m.wrapper.find(`[data-testid="${view}"]`).trigger('click');
    expect(actionsOf(m)).toEqual(['marzo.pdf', 'foto.png']);
    await menu(m, 'marzo.pdf', 'none');
    expect(offered()).toEqual(['files-action-open', 'files-action-download']);
  });

  it('the folder open has none either for who can only look', async () => {
    const m = await open(IN_INVOICES, listing({ folder: 'Facturas', can: NOTHING }));
    expect(m.wrapper.find('[data-testid="files-folder-actions"]').exists()).toBe(false);
  });

  it.each([
    [{ upload: true, delete: false }, ['files-action-rename']],
    [{ upload: false, delete: true }, ['files-action-delete']],
    [{ upload: true, delete: true }, ['files-action-rename', 'files-action-move', 'files-action-delete']],
  ])('with %j a folder has it, in the list and open, with what that allows', async (can, actions) => {
    const inList = await open({}, listing({ can }));
    expect(actionsOf(inList)).toEqual(['Contratos', 'Facturas', 'marzo.pdf', 'foto.png']);
    await menu(inList, 'Facturas', 'none');
    expect(offered()).toEqual(actions);
    inList.wrapper.unmount();

    const opened = await open(IN_INVOICES, listing({ folder: 'Facturas', can }));
    await menu(opened, null, 'none');
    expect(offered()).toEqual(actions);
  });
});

describe('FilesPage · rename and move', () => {
  it('renames with the current name written in, and says so', async () => {
    const m = await open({ onApi: () => reply(200, { path: 'abril.pdf', name: 'abril.pdf' }) });
    await menu(m, 'marzo.pdf', 'rename');
    expect((byTestid('files-rename-name') as HTMLElement & { value: string }).value).toBe('marzo.pdf');
    await input('files-rename-name', 'abril.pdf');
    byTestid('files-rename-dialog-submit')?.click();
    await flush();
    expect(posted(m)).toEqual([['/api/files/rename', { path: 'marzo.pdf', name: 'abril.pdf' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Renamed.');
  });

  it('a refused rename keeps the dialog with the sentence of why', async () => {
    const m = await open({ onApi: () => taken('name') });
    await menu(m, 'marzo.pdf', 'rename');
    await input('files-rename-name', 'foto.png');
    byTestid('files-rename-dialog-submit')?.click();
    await flush();
    expect(said('files-rename-name')).toBe(EXISTS);
    byTestid('files-rename-name')?.dispatchEvent(new Event('input', { bubbles: true }));
    await input('files-rename-name', 'foto-2.png');
    expect(said('files-rename-name')).toBeFalsy();
  });

  it('a new folder refused for its name says why until another is typed', async () => {
    const m = await open({ onApi: () => taken('name') });
    await m.wrapper.find('[data-testid="files-new-folder"]').trigger('click');
    await flush();
    await input('files-new-folder-name', 'Facturas');
    byTestid('files-new-folder-dialog-submit')?.click();
    await flush();
    expect(said('files-new-folder-name')).toBe(EXISTS);
    byTestid('files-new-folder-name')?.dispatchEvent(new Event('input', { bubbles: true }));
    await input('files-new-folder-name', 'Facturas 2');
    expect(said('files-new-folder-name')).toBeFalsy();
  });

  it('a move refused says why until another folder is chosen', async () => {
    const m = await open({ onApi: () => taken('to') });
    await menu(m, 'marzo.pdf', 'move');
    const choose = async (to: string) => {
      document.querySelector<HTMLElement>(`[data-testid="files-move-option"][data-to="${to}"]`)?.click();
      await flush();
    };
    await choose('Facturas');
    byTestid('files-move-dialog-submit')?.click();
    await flush();
    expect(byTestid('files-move-dialog-error')?.textContent).toContain(EXISTS);
    await choose('Contratos');
    expect(byTestid('files-move-dialog-error')).toBeNull();
  });

  it('the open folder has its own menu beside its path; renamed, the screen follows it', async () => {
    const m = await open(
      {
        path: '/files?folder=Facturas%2F2026',
        onApi: () => reply(200, { path: 'Facturas/Año 2026', name: 'Año 2026' }),
      },
      listing({ folder: 'Facturas/2026' }),
    );
    await menu(m, null, 'rename');
    expect((byTestid('files-rename-name') as HTMLElement & { value: string }).value).toBe('2026');
    await input('files-rename-name', 'Año 2026');
    byTestid('files-rename-dialog-submit')?.click();
    await flush();
    expect(posted(m)).toEqual([['/api/files/rename', { path: 'Facturas/2026', name: 'Año 2026' }]]);
    expect(m.router.currentRoute.value.query.folder).toBe('Facturas/Año 2026');
  });

  it('the top has no menu of its own', async () => {
    const m = await open();
    expect(m.wrapper.find('[data-testid="files-folder-actions"]').exists()).toBe(false);
  });

  it('moves to the folder chosen and says where it went, the top named «Files»', async () => {
    const m = await open({ onApi: () => reply(200, { path: 'Facturas/2026/marzo.pdf', name: 'marzo.pdf' }) });
    await menu(m, 'marzo.pdf', 'move');
    const options = [...document.querySelectorAll<HTMLElement>('[data-testid="files-move-option"]')];
    expect(options.map((o) => o.dataset.to)).toEqual(['', 'Contratos', 'Facturas', 'Facturas/2026']);
    options.find((o) => o.dataset.to === 'Facturas/2026')?.click();
    await flush();
    byTestid('files-move-dialog-submit')?.click();
    await flush();
    expect(posted(m)).toEqual([['/api/files/move', { path: 'marzo.pdf', to: 'Facturas/2026' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Moved to “2026”.');
  });

  it('a folder is never offered to move inside itself', async () => {
    const m = await open();
    await menu(m, 'Facturas', 'move');
    const options = [...document.querySelectorAll<HTMLElement>('[data-testid="files-move-option"]')];
    expect(options.map((o) => o.dataset.to)).toEqual(['', 'Contratos']);
  });

  it('a refused move reads a sentence, never the key', async () => {
    const m = await open({
      onApi: () => reply(409, { error: { code: 'base.file_already_there', message: 'x' } }),
    });
    await menu(m, 'marzo.pdf', 'move');
    byTestid('files-move-dialog-submit')?.click();
    await flush();
    expect(byTestid('files-move-dialog-error')?.textContent).toContain('It is already in that folder.');
    expect(byTestid('files-move-dialog-error')?.textContent).not.toContain('base.files');
  });

  it('dragging a file onto a folder of the tree moves it there', async () => {
    const m = await open({ onApi: () => reply(200, { path: 'Contratos/marzo.pdf', name: 'marzo.pdf' }) });
    await m.wrapper.find('[data-item="marzo.pdf"]').trigger('dragstart', { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    await m.wrapper.find('[data-testid="files-tree"] [data-folder="Contratos"]').trigger('drop');
    await flush();
    expect(posted(m)).toEqual([['/api/files/move', { path: 'marzo.pdf', to: 'Contratos' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Moved to “Contratos”.');
  });

  it('«Files» of the tree takes what comes from a folder, never what is already at the top', async () => {
    const over = () => {
      const event = new Event('dragover', { bubbles: true, cancelable: true });
      m.wrapper.find('[data-testid="files-root"]').element.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const m = await open(
      { path: '/files?folder=Facturas', onApi: () => reply(200, { path: 'nota.pdf', name: 'nota.pdf' }) },
      listing({ folder: 'Facturas', crumbs: [{ path: 'Facturas', name: 'Facturas' }], files: [file('Facturas/nota.pdf')] }),
    );
    await m.wrapper.find('[data-item="Facturas/nota.pdf"]').trigger('dragstart', { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    expect(over()).toBe(true);
    await m.wrapper.find('[data-testid="files-root"]').trigger('drop');
    await flush();
    expect(posted(m)).toEqual([['/api/files/move', { path: 'Facturas/nota.pdf', to: '' }]]);

    const top = await open();
    await top.wrapper.find('[data-item="marzo.pdf"]').trigger('dragstart', { dataTransfer: { setData: vi.fn(), effectAllowed: '' } });
    const event = new Event('dragover', { bubbles: true, cancelable: true });
    top.wrapper.find('[data-testid="files-root"]').element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('FilesPage · delete', () => {
  it('asks first, deletes and says so', async () => {
    mocks.confirm.mockResolvedValue(true);
    const m = await open({ onApi: () => reply(200, { path: 'marzo.pdf', folder: false }) });
    await menu(m, 'marzo.pdf', 'delete');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Delete file',
        message: 'You are about to delete “marzo.pdf”. This cannot be undone.',
        tone: 'danger',
      }),
    );
    expect(posted(m)).toEqual([['/api/files/delete', { path: 'marzo.pdf' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('File deleted.');
  });

  it('a folder says everything in it goes too; deleting the open one goes up', async () => {
    mocks.confirm.mockResolvedValue(true);
    const m = await open(
      { path: '/files?folder=Facturas%2F2026', onApi: () => reply(200, { path: 'Facturas/2026', folder: true }) },
      listing({ folder: 'Facturas/2026' }),
    );
    await menu(m, null, 'delete');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Delete folder',
        message: 'You are about to delete “2026” and everything in it. This cannot be undone.',
      }),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Folder deleted.');
    expect(m.router.currentRoute.value.query.folder).toBe('Facturas');
  });

  it('«Cancel» deletes nothing', async () => {
    mocks.confirm.mockResolvedValue(false);
    const m = await open();
    await menu(m, 'marzo.pdf', 'delete');
    await flush();
    expect(posted(m)).toEqual([]);
  });

  it('a session that ended shows no notice: the page is going to the way in (BASE-F58)', async () => {
    mocks.confirm.mockResolvedValue(true);
    const m = await open({ onApi: () => reply(401, { error: { code: 'unauthorized', message: 'x' } }) });
    await menu(m, 'marzo.pdf', 'delete');
    await flush();
    expect(posted(m)).toHaveLength(1);
    expect(toastError).not.toHaveBeenCalled();
  });
});

describe('FilesPage · a session that ended', () => {
  it('reads as that where the page stays (a download does not reload it)', async () => {
    vi.mocked(fetchFile).mockRejectedValue(Object.assign(new Error('x'), { code: 'unauthorized' }));
    const m = await open();
    await menu(m, 'marzo.pdf', 'download');
    await flush();
    expect(toastError).toHaveBeenCalledWith(
      'Could not download “marzo.pdf”: Your session has expired. Sign in again and try once more.',
    );
  });
});
