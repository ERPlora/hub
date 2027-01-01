// Files (BASE-F72): the tree, the open folder's folders and files, the space used, searching and what a read that
// failed says; and Android's Back on its windows with something typed in.
import { describe, expect, it, vi } from 'vitest';

import { byTestid, file, freshEachTest, input, listing, menu, OP, open } from '../__tests__/files-page';
import { mocks } from '../__tests__/files-page-spies';
import { errorFrame, flush, subId } from '../__tests__/mount-base';
import { bringTheConnectionBack, dropTheConnection, reconnectingNotice } from '../__tests__/offline-screen';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/files-page-spies')).componentsWithSpies(importOriginal));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('../__tests__/files-page-spies')).sdkWithFetchSpy(importOriginal));
vi.mock('../lib/download', async () => (await import('../__tests__/files-page-spies')).downloadWithSaveSpy());
vi.mock('@ionic/vue', async (importOriginal) => (await import('../__tests__/files-page-spies')).ionicWithWindowStubs(importOriginal));

freshEachTest();

const params = (m: Awaited<ReturnType<typeof open>>) => m.client.stream.subscriptions(OP).map((sub) => sub.params);

describe('FilesPage · see', () => {
  it('follows the root live, loading meanwhile', async () => {
    const m = await open({}, null);
    expect(params(m)).toEqual([{ folder: '' }]);
    expect(m.wrapper.find('[data-testid="files-loading"]').text()).toContain('Loading files');
  });

  it('paints the tree, the open folder’s folders and files, and the space used', async () => {
    const m = await open();
    expect(m.wrapper.findAll('[data-testid="files-tree"] [data-folder]').map((n) => n.text())).toEqual([
      'Contratos',
      'Facturas',
      '2026',
    ]);
    expect(m.wrapper.findAll('[data-item]').map((n) => n.attributes('data-item'))).toEqual([
      'Contratos',
      'Facturas',
      'marzo.pdf',
      'foto.png',
    ]);
    expect(m.wrapper.find('[data-testid="files-space"]').text()).toBe('Space: 1.5 MB used · No limit');
  });

  it('with the plan’s space, how much of it is used: one line and a bar at the exact share', async () => {
    // 600 KB of 1 MB: a bar in rounded GB would read «0 GB of 0 GB · 0 %».
    const m = await open({}, listing({ space: { used_bytes: 600 * 1024, limit_bytes: 1024 ** 2 } }));
    const space = m.wrapper.find('[data-testid="files-space"]');
    expect(space.find('.usage-meter__label').text()).toBe('Space: 600 KB of 1 MB');
    expect(space.find('.usage-meter__value').exists()).toBe(false);
    expect(space.find('.usage-meter__percent').text()).toBe('59%');
    expect(space.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('59');
    expect(m.wrapper.text()).not.toContain('GB');
  });

  it('opens a folder from the tree, the list or the path, and the address says which', async () => {
    const m = await open();
    await m.wrapper.find('[data-testid="files-tree"] [data-folder="Facturas/2026"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.query.folder).toBe('Facturas/2026');
    expect(params(m)).toEqual([{ folder: 'Facturas/2026' }]);
    await m.result(m.call, OP, listing({ folder: 'Facturas/2026', crumbs: [
      { path: 'Facturas', name: 'Facturas' },
      { path: 'Facturas/2026', name: '2026' },
    ], files: [] }));
    expect(m.wrapper.findAll('[data-crumb]').map((c) => c.text())).toEqual(['Files', 'Facturas', '2026']);
    await m.wrapper.find('[data-crumb=""]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.query.folder).toBeUndefined();
  });

  it('while another folder loads, «Loading files…» shows: never the files of the folder before', async () => {
    const m = await open();
    expect(m.wrapper.find('[data-item="marzo.pdf"]').exists()).toBe(true);
    await m.wrapper.find('[data-testid="files-tree"] [data-folder="Contratos"]').trigger('click');
    await flush();
    expect(m.wrapper.find('[data-testid="files-loading"]').text()).toContain('Loading files');
    expect(m.wrapper.find('[data-item="marzo.pdf"]').exists()).toBe(false);
    await m.result(m.call, OP, listing({ folder: 'Contratos', crumbs: [{ path: 'Contratos', name: 'Contratos' }], files: [file('Contratos/nda.pdf')] }));
    expect(m.wrapper.find('[data-testid="files-loading"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-item="Contratos/nda.pdf"]').exists()).toBe(true);
  });

  it('a folder in the list opens with a tap', async () => {
    const m = await open();
    await m.wrapper.find('[data-item="Facturas"] [data-testid="files-item-main"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.query.folder).toBe('Facturas');
  });

  it('on a narrow screen the tree folds into a selector with every folder', async () => {
    const m = await open();
    const options = m.wrapper.findAll('[data-testid="files-folder-select"] ion-select-option');
    expect(options.map((o) => (o.element as HTMLElement & { value: string }).value)).toEqual([
      '',
      'Contratos',
      'Facturas',
      'Facturas/2026',
    ]);
  });

  it('the selector shows the open folder by its name, never with the indentation of the tree', async () => {
    const m = await open(
      { path: '/files?folder=Facturas%2F2026' },
      listing({ folder: 'Facturas/2026', crumbs: [{ path: 'Facturas', name: 'Facturas' }, { path: 'Facturas/2026', name: '2026' }] }),
    );
    const select = m.wrapper.find('[data-testid="files-folder-select"] ion-select').element as HTMLElement & {
      selectedText?: string;
    };
    expect(select.selectedText ?? select.getAttribute('selected-text')).toBe('2026');
  });

  it('searches only the open folder, and says when nothing matches', async () => {
    const m = await open();
    await input('files-search', 'MARZ');
    expect(m.wrapper.findAll('[data-item]').map((n) => n.attributes('data-item'))).toEqual(['marzo.pdf']);
    await input('files-search', 'abril');
    expect(m.wrapper.find('[data-testid="files-no-match"]').text()).toContain('No file in this folder matches “abril”');
  });

  it('switches between grid and list, the list with each file’s size and date', async () => {
    const m = await open();
    expect(m.wrapper.find('[data-testid="files-items"]').classes()).toContain('files-grid');
    await m.wrapper.find('[data-testid="files-view-list"]').trigger('click');
    expect(m.wrapper.find('[data-testid="files-items"]').classes()).toContain('files-list');
    expect(m.wrapper.find('[data-item="marzo.pdf"]').text()).toContain('2 KB');
    expect(m.wrapper.find('[data-testid="files-view-list"]').attributes('aria-pressed')).toBe('true');
  });

  it('a name is cut in what it says, never in its extension; the whole name is its title', async () => {
    const long = 'supplier price list for the second quarter.csv';
    const m = await open({}, listing({ files: [file(long, { content_type: 'text/plain', preview: 'table' })] }));
    await m.wrapper.find('[data-testid="files-view-list"]').trigger('click');
    const name = m.wrapper.find(`[data-item="${long}"] .files-item-name`);
    expect(name.attributes('title')).toBe(long);
    expect(name.find('.files-item-stem').text()).toBe('supplier price list for the second quarter');
    expect(name.find('.files-item-ext').text()).toBe('.csv');
    expect(name.text()).toBe(long);
    // The size and the date go with the name in one block: beside it on a wide screen, under it on a phone.
    expect(m.wrapper.find(`[data-item="${long}"] .files-item-text .files-item-meta`).exists()).toBe(true);
    const folder = m.wrapper.find('[data-item="Facturas"] .files-item-name');
    expect(folder.find('.files-item-ext').exists()).toBe(false);
    expect(folder.text()).toBe('Facturas');
  });

  it('an empty folder says «No files», and who runs the business is told how to add some', async () => {
    const m = await open({}, listing({ folders: [], files: [] }));
    expect(m.wrapper.find('[data-testid="files-empty"]').text()).toContain('No files');
    expect(m.wrapper.find('[data-testid="files-empty"]').text()).toContain('Upload a file or drag it here.');
  });

  it('a listing that could not be read says why, never «check the connection» for all, with «Retry»', async () => {
    const m = await open({}, null);
    m.call.push(errorFrame(subId(m.client, OP), 'base.file_store_unavailable'));
    await flush();
    const error = m.wrapper.find('[data-testid="files-error"]');
    expect(error.text()).toContain('The files could not be loaded');
    expect(error.text()).toContain('The file store did not answer. Try again in a moment.');
    expect(m.wrapper.find('[data-testid="files-retry"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-item]').exists()).toBe(false);
  });

  it('a folder that is not there any more says so', async () => {
    const m = await open({ path: '/files?folder=Nadie' }, null);
    m.call.push(errorFrame(subId(m.client, OP), 'base.file_folder_missing'));
    await flush();
    expect(m.wrapper.find('[data-testid="files-error"]').text()).toContain('That folder no longer exists.');
  });

  it('without the connection before the listing arrives, it says «Reconnecting…» and keeps loading (hub#5499)', async () => {
    const m = await open({}, null);
    await dropTheConnection(m);
    expect(reconnectingNotice(m).text()).toBe('Reconnecting…');
    expect(m.wrapper.find('[data-testid="files-loading"]').exists()).toBe(true);

    await m.result(await bringTheConnectionBack(m), OP, listing());
    expect(reconnectingNotice(m).exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="files-loading"]').exists()).toBe(false);
  });

  it('in Spanish', async () => {
    const m = await open({ locale: 'es' });
    expect(m.wrapper.find('[data-testid="files-space"]').text()).toBe('Espacio: 1,5 MB en uso · Sin límite');
    expect(m.wrapper.find('[data-testid="files-folders-label"]').text()).toBe('Carpetas');
  });

  it('the search box is named by its hint in the person’s language, never Ionic’s English «search text»', async () => {
    mocks.syncSearchbarInputName.mockClear();
    await open({ locale: 'es' });
    const search = byTestid('files-search');
    const calls = mocks.syncSearchbarInputName.mock.calls as unknown as [ParentNode, () => string][];
    // The shared helper names the first ion-searchbar under the root it gets: that one has to be Files' box.
    expect(calls.map(([root, name]) => [root.querySelector('ion-searchbar'), name()])).toContainEqual([search, 'Buscar archivos…']);
  });
});

describe('FilesPage: Android Back with unsaved changes (hub#1046, BASE-F05)', () => {
  it('New folder: as opened closes; a change asks; restored as opened closes again', async () => {
    const m = await open();
    await m.wrapper.find('[data-testid="files-new-folder"]').trigger('click');
    await flush();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => byTestid('files-new-folder-dialog'),
      change: () => input('files-new-folder-name', '2027'),
      restore: () => input('files-new-folder-name', ''),
      confirm: mocks.confirm,
    });
  });

  it('Rename: as opened closes; a change asks; restored as opened closes again', async () => {
    const m = await open();
    await menu(m, 'marzo.pdf', 'rename');
    const { expectUnsavedFormAsksBeforeClosing } = await import('../__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => byTestid('files-rename-dialog'),
      change: () => input('files-rename-name', 'abril.pdf'),
      restore: () => input('files-rename-name', 'marzo.pdf'),
      confirm: mocks.confirm,
    });
  });
});
