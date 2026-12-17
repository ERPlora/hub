// Opening a file of a message (an email, a chat): the Hub brings it at that moment; a browser opens what it can show (a
// PDF, an image, a text) in a new tab, opened at the tap so no blocker stops it, and saves anything else; the installed
// app saves it to the device's Downloads.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { openAttachment, viewable } from './attachments';

const mocks = vi.hoisted(() => ({ tapStartedAnAction: vi.fn(), toastSuccess: vi.fn(async () => undefined) }));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  tapStartedAnAction: mocks.tapStartedAnAction,
  toastSuccess: mocks.toastSuccess,
}));

const PDF = { filename: 'presupuesto.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.4') };
const ZIP = { filename: 'fotos.zip', content_type: 'application/zip', content_base64: btoa('PK') };
const t = (key: string) => key;

afterEach(() => vi.restoreAllMocks());

function fakeWindow() {
  const tab = { location: { href: '' }, close: vi.fn() };
  return { tab, win: { open: vi.fn(() => tab) } };
}

describe('viewable', () => {
  it('is what a browser shows by itself: a PDF, an image or a text', () => {
    expect(['application/pdf', 'image/png', 'text/plain'].map(viewable)).toEqual([true, true, true]);
    expect(['application/zip', 'application/vnd.ms-excel', 'image/svg+xml'].map(viewable)).toEqual([false, false, false]);
  });
});

describe('openAttachment', () => {
  it('opens a PDF in the tab it opened at the tap, once the file came', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/1');
    const { tab, win } = fakeWindow();
    await openAttachment({ name: 'presupuesto.pdf', content_type: 'application/pdf' }, async () => PDF, { t, win });
    expect(win.open).toHaveBeenCalledWith('', '_blank');
    expect(tab.location.href).toBe('blob:hub/1');
  });

  it('saves a file a browser cannot show, without opening a tab', async () => {
    const created = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/2');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { win } = fakeWindow();
    await openAttachment({ name: 'fotos.zip', content_type: 'application/zip' }, async () => ZIP, { t, win });
    expect(win.open).not.toHaveBeenCalled();
    expect(created).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
  });

  it('hands any file to the installed app, which saves it to the device’s Downloads', async () => {
    const invoke = vi.fn(async () => ({ path: 'Download/presupuesto.pdf' }));
    const win = { open: vi.fn(), __TAURI__: { core: { invoke } } };
    await openAttachment({ name: 'presupuesto.pdf', content_type: 'application/pdf' }, async () => PDF, { t, win });
    expect(win.open).not.toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith('save_download', { name: 'presupuesto.pdf', dataBase64: PDF.content_base64 });
  });

  it('closes the tab it opened and says why when the file could not be brought', async () => {
    const { tab, win } = fakeWindow();
    const gone = Object.assign(new Error('This email is no longer in the mailbox.'), { code: 'email_inbox.attachment_gone' });
    await expect(
      openAttachment({ name: 'presupuesto.pdf', content_type: 'application/pdf' }, async () => Promise.reject(gone), { t, win }),
    ).rejects.toBe(gone);
    expect(tab.close).toHaveBeenCalled();
  });

  it('tells the shell’s guard, in the tap itself, that it started an action: its quick repeat brings no second file', () => {
    mocks.tapStartedAnAction.mockClear();
    const win = { open: vi.fn(), __TAURI__: { core: { invoke: vi.fn() } } };
    void openAttachment({ name: 'fotos.zip', content_type: 'application/zip' }, () => new Promise(() => undefined), { t, win });
    expect(mocks.tapStartedAnAction).toHaveBeenCalledOnce();
  });
});
