// Opening a file of a message (an email, a chat): the Hub brings it at that moment; a browser opens it as browser-file.ts
// says (its tests: what it shows by itself in a tab opened at the tap, anything else saved), and the installed app saves
// it to the device's Downloads.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { openAttachment } from './attachments';

const mocks = vi.hoisted(() => ({
  tapStartedAnAction: vi.fn(),
  toastSuccess: vi.fn(async () => undefined),
  openInBrowser: vi.fn(async () => undefined),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  tapStartedAnAction: mocks.tapStartedAnAction,
  toastSuccess: mocks.toastSuccess,
}));
vi.mock('./browser-file', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./browser-file')>()),
  openInBrowser: mocks.openInBrowser,
}));

const PDF = { filename: 'presupuesto.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.4') };
const FILE = { name: 'presupuesto.pdf', content_type: 'application/pdf' };
const t = (key: string) => key;

afterEach(() => vi.clearAllMocks());

describe('openAttachment', () => {
  it('in a browser, opens it as a browser does, at the tap', async () => {
    const win = { open: vi.fn() };
    const fetchIt = async () => PDF;
    await openAttachment(FILE, fetchIt, { t, win });
    expect(mocks.openInBrowser).toHaveBeenCalledWith(FILE, fetchIt, win);
  });

  it('hands any file to the installed app, which saves it to the device’s Downloads', async () => {
    const invoke = vi.fn(async () => ({ path: 'Download/presupuesto.pdf' }));
    const win = { open: vi.fn(), __TAURI__: { core: { invoke } } };
    await openAttachment(FILE, async () => PDF, { t, win });
    expect(win.open).not.toHaveBeenCalled();
    expect(mocks.openInBrowser).not.toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith('save_download', { name: 'presupuesto.pdf', dataBase64: PDF.content_base64 });
  });

  it('in the installed app, says why when the file could not be brought', async () => {
    const gone = Object.assign(new Error('This email is no longer in the mailbox.'), { code: 'email_inbox.attachment_gone' });
    const win = { open: vi.fn(), __TAURI__: { core: { invoke: vi.fn() } } };
    await expect(openAttachment(FILE, async () => Promise.reject(gone), { t, win })).rejects.toBe(gone);
  });

  it('tells the shell’s guard, in the tap itself, that it started an action: its quick repeat brings no second file', () => {
    const win = { open: vi.fn(), __TAURI__: { core: { invoke: vi.fn() } } };
    void openAttachment({ name: 'fotos.zip', content_type: 'application/zip' }, () => new Promise(() => undefined), { t, win });
    expect(mocks.tapStartedAnAction).toHaveBeenCalledOnce();
    void openAttachment(FILE, async () => PDF, { t, win: { open: vi.fn() } });
    expect(mocks.tapStartedAnAction).toHaveBeenCalledTimes(2);
  });
});
