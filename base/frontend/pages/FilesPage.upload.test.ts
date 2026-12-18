// Files (BASE-F73): uploading into the open folder, by choosing the files or dropping them, making a new folder, and
// who may do it.
import { FilePicker } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { byTestid, freshEachTest, input, listing, menu, open, posted, reply } from '../__tests__/files-page';
import { EMPLOYEE, flush } from '../__tests__/mount-base';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/files-page-spies')).componentsWithSpies(importOriginal));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('../__tests__/files-page-spies')).sdkWithFetchSpy(importOriginal));
vi.mock('../lib/download', async () => (await import('../__tests__/files-page-spies')).downloadWithSaveSpy());
vi.mock('@ionic/vue', async (importOriginal) => (await import('../__tests__/files-page-spies')).ionicWithWindowStubs(importOriginal));

freshEachTest();

const STAFF = { ...EMPLOYEE, permissions: [...EMPLOYEE.permissions, 'base.view_files'] };
/** The JSON body of an API call. */
const sent = (call: { init: RequestInit }) => JSON.parse(String(call.init.body)) as Record<string, unknown>;

describe('FilesPage · upload and new folder', () => {
  function choose(m: Awaited<ReturnType<typeof open>>, files: File[]) {
    const element = m.wrapper.find('[data-testid="files-upload-input"]').element as HTMLInputElement;
    Object.defineProperty(element, 'files', { value: files, configurable: true });
    element.dispatchEvent(new Event('change'));
  }

  function dropOnManager(m: Awaited<ReturnType<typeof open>>, files: File[]) {
    const drop = new Event('drop', { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], files } });
    m.wrapper.find('[data-testid="files-manager"]').element.dispatchEvent(drop);
  }

  it('«Upload file» opens a file picker titled like the button, for several files and without the Hub’s own files', async () => {
    const m = await open();
    const picker = m.wrapper.findComponent(FilePicker);
    expect([picker.props('title'), picker.props('accept'), picker.props('multiple'), picker.props('appSources'), picker.props('testid')]).toEqual([
      'Upload file',
      '',
      true,
      false,
      'files-upload-input',
    ]);
    const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      await m.wrapper.find('[data-testid="files-upload"]').trigger('click');
      expect(opened.mock.contexts).toEqual([m.wrapper.find('[data-testid="files-upload-input"]').element]);
    } finally {
      opened.mockRestore();
    }
  });

  it('uploads each chosen file into the open folder, in base64, and says so', async () => {
    const m = await open({
      onApi: (call) => reply(200, { path: 'x', name: sent(call).name, size: 3 }),
    });
    choose(m, [new File(['abc'], 'a.txt'), new File(['xyz'], 'b.txt')]);
    await flush();
    await flush();
    expect(posted(m)).toEqual([
      ['/api/files/upload', { folder: '', name: 'a.txt', content_base64: 'YWJj' }],
      ['/api/files/upload', { folder: '', name: 'b.txt', content_base64: 'eHl6' }],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Files uploaded.');
  });

  it('says when a file went up under another name', async () => {
    const m = await open({ onApi: () => reply(200, { path: 'a (1).txt', name: 'a (1).txt', size: 3 }) });
    choose(m, [new File(['abc'], 'a.txt')]);
    await flush();
    await flush();
    expect(toastSuccess).toHaveBeenCalledWith('Uploaded as “a (1).txt”: there was already one with that name.');
  });

  it('a file past 25 MB is refused here, before sending it', async () => {
    const m = await open();
    const big = new File(['x'], 'grande.mp4');
    Object.defineProperty(big, 'size', { value: 25 * 1024 * 1024 + 1 });
    choose(m, [big]);
    await flush();
    expect(posted(m)).toEqual([]);
    expect(toastError).toHaveBeenCalledWith(
      'Could not upload “grande.mp4”: That file weighs more than 25 MB, the most Files takes.',
    );
  });

  it('a batch with files kept and files refused says both in one notice: a second would close the first', async () => {
    const m = await open({
      onApi: (call) =>
        sent(call).name === 'virus.exe'
          ? reply(422, { error: { code: 'base.file_type_refused', message: 'x' } })
          : reply(200, { path: 'b.pdf', name: 'b.pdf', size: 1 }),
    });
    choose(m, [new File(['MZ'], 'virus.exe'), new File(['x'], 'b.pdf')]);
    await flush();
    await flush();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(1);
    // One line of sentences (a notice paints a line break as a space), what was kept first.
    expect(vi.mocked(toastError).mock.calls[0][0]).toBe(
      'Files uploaded. Could not upload “virus.exe”: Programs (.exe) can\'t be kept in Files: they could harm whoever opens them.',
    );
  });

  it('a refusal of the server reads its own sentence: a program, the plan’s space', async () => {
    const m = await open(
      {
        onApi: (call) =>
          sent(call).name === 'virus.exe'
            ? reply(422, { error: { code: 'base.file_type_refused', message: 'x' } })
            : reply(409, { error: { code: 'base.file_no_space', message: 'x' } }),
      },
      listing({ space: { used_bytes: 10, limit_bytes: 1024 ** 3 } }),
    );
    choose(m, [new File(['MZ'], 'virus.exe'), new File(['x'], 'b.pdf')]);
    await flush();
    await flush();
    const said = String(vi.mocked(toastError).mock.calls[0][0]);
    expect(said).toContain('Could not upload “virus.exe”: Programs (.exe) can\'t be kept in Files');
    expect(said).toContain('Could not upload “b.pdf”: There is no space left for that file: your plan includes 1 GB.');
    // Each refusal its own sentence, one after the other on one line.
    expect(said).not.toMatch(/\n/);
    expect(said).toMatch(/opens them\. Could not upload “b\.pdf”/);
  });

  it('dropping files on the manager uploads them', async () => {
    const m = await open({ onApi: () => reply(200, { path: 'a.txt', name: 'a.txt', size: 3 }) });
    dropOnManager(m, [new File(['abc'], 'a.txt')]);
    await flush();
    await flush();
    expect(posted(m)).toEqual([['/api/files/upload', { folder: '', name: 'a.txt', content_base64: 'YWJj' }]]);
  });

  it('darkens the whole screen behind a card while files are dragged, and takes them anywhere on the page', async () => {
    const m = await open({ onApi: () => reply(200, { path: 'a.txt', name: 'a.txt', size: 3 }) });
    const drag = (target: Element | null | undefined, type: string): Event => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files: [new File(['abc'], 'a.txt')], dropEffect: 'none' } });
      target?.dispatchEvent(event);
      return event;
    };
    const manager = m.wrapper.find('[data-testid="files-manager"]').element;
    const header = manager.closest('.ion-page')?.querySelector('ion-header');
    expect(header).toBeTruthy();
    expect(drag(header, 'dragenter').defaultPrevented).toBe(true);
    await flush();
    expect(byTestid('files-drop')?.parentElement).toBe(document.body);
    expect(byTestid('files-drop')?.textContent).toContain('Drop the files to upload them here');
    expect(drag(header, 'drop').defaultPrevented).toBe(true);
    await flush();
    await flush();
    expect(posted(m)).toEqual([['/api/files/upload', { folder: '', name: 'a.txt', content_base64: 'YWJj' }]]);
  });

  it('makes a new folder in the open one', async () => {
    const m = await open(
      { path: '/files?folder=Facturas', onApi: () => reply(200, { path: 'Facturas/2027', name: '2027' }) },
      listing({ folder: 'Facturas', crumbs: [{ path: 'Facturas', name: 'Facturas' }] }),
    );
    await m.wrapper.find('[data-testid="files-new-folder"]').trigger('click');
    await flush();
    await input('files-new-folder-name', '2027');
    byTestid('files-new-folder-dialog-submit')?.click();
    await flush();
    expect(posted(m)).toEqual([['/api/files/folder', { parent: 'Facturas', name: '2027' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Folder created.');
  });

  it('what is dropped or chosen while a file goes up waits behind it: the count grows and one notice tells of all', async () => {
    let answerFirst: (response: Response) => void = () => undefined;
    const m = await open({
      onApi: (call) =>
        sent(call).name === 'big.pdf'
          ? new Promise<Response>((resolve) => (answerFirst = resolve))
          : reply(200, { path: 'x', name: sent(call).name, size: 1 }),
    });
    dropOnManager(m, [new File(['abc'], 'big.pdf')]);
    await flush();
    expect(byTestid('files-progress')?.textContent).toContain('Uploading 1 of 1…');
    dropOnManager(m, [new File(['xyz'], 'later.txt')]);
    await flush();
    expect(byTestid('files-progress')?.textContent).toContain('Uploading 1 of 2…');
    expect(m.wrapper.find('[data-testid="files-upload"]').attributes('disabled')).toBeUndefined();
    choose(m, [new File(['x'], 'chosen.txt')]);
    await flush();
    expect(byTestid('files-progress')?.textContent).toContain('Uploading 1 of 3…');
    answerFirst(reply(200, { path: 'big.pdf', name: 'big.pdf', size: 3 }));
    await flush();
    await flush();
    expect(m.net.api.map((call) => sent(call).name)).toEqual(['big.pdf', 'later.txt', 'chosen.txt']);
    expect(byTestid('files-progress')).toBeNull();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(toastSuccess).toHaveBeenCalledWith('Files uploaded.');
  });

  it('who does not run the business has no upload nor new folder, and no changes in the menu', async () => {
    const m = await open({ session: STAFF }, listing({ can: { upload: false, delete: false } }));
    expect(m.wrapper.find('[data-testid="files-upload"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="files-new-folder"]').exists()).toBe(false);
    await menu(m, 'marzo.pdf', 'open');
    await m.wrapper.find('[data-item="marzo.pdf"] [data-testid="files-item-actions"]').trigger('click');
    await flush();
    expect(byTestid('files-action-download')).not.toBeNull();
    for (const action of ['rename', 'move', 'delete']) expect(byTestid(`files-action-${action}`)).toBeNull();
  });
});
