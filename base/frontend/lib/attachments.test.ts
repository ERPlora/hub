// Opening a file of a message (an email, a chat): the Hub brings it at that moment. What the Hub's viewer shows (a PDF,
// a text, a picture) is handed to it with its name, its kind and its bytes, in a browser and in the installed app alike:
// a tab could only name it with a code. Anything else is saved under its name.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { openAttachment, previewOf } from './attachments';

const mocks = vi.hoisted(() => ({
  tapStartedAnAction: vi.fn(),
  toastSuccess: vi.fn(async () => undefined),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  tapStartedAnAction: mocks.tapStartedAnAction,
  toastSuccess: mocks.toastSuccess,
}));

const PDF = { filename: 'justificante-cita.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.4') };
const FILE = { name: 'justificante-cita.pdf', content_type: 'application/pdf', size: 86016 };
const ZIP = { name: 'fotos.zip', content_type: 'application/zip', size: 2048 };
const t = (key: string) => key;

afterEach(() => vi.clearAllMocks());

describe('previewOf', () => {
  it('is the kind the viewer shows: a PDF, a text, a picture; an SVG, which may carry script, and the rest are saved', () => {
    expect(['application/pdf', 'text/plain', 'image/png', 'IMAGE/JPEG'].map(previewOf)).toEqual(['pdf', 'text', 'image', 'image']);
    expect(['image/svg+xml', 'application/zip', 'text/csv', ''].map(previewOf)).toEqual(['', '', '', '']);
  });
});

describe('openAttachment', () => {
  it('hands a PDF to the viewer with its name, its kind and its bytes, and opens no tab', async () => {
    const win = { open: vi.fn() };
    const show = vi.fn();
    await openAttachment(FILE, async () => PDF, { t, win, show });
    expect(win.open).not.toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith({
      file: { path: '', name: 'justificante-cita.pdf', size: 86016, content_type: 'application/pdf', preview: 'pdf' },
      blob: expect.any(Blob),
    });
    const { blob } = show.mock.calls[0][0] as { blob: Blob };
    expect(blob.type).toBe('application/pdf');
    expect(await blob.text()).toBe('%PDF-1.4');
  });

  it('in the installed app shows it in the viewer too, never sending it to Downloads', async () => {
    const invoke = vi.fn();
    const show = vi.fn();
    await openAttachment(FILE, async () => PDF, { t, win: { open: vi.fn(), __TAURI__: { core: { invoke } } }, show });
    expect(invoke).not.toHaveBeenCalled();
    expect(show).toHaveBeenCalledOnce();
  });

  it('saves anything else under its name: in a browser, through a link that downloads it', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/9');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    const show = vi.fn();
    const zip = { filename: 'fotos.zip', content_type: 'application/zip', content_base64: btoa('PK') };
    await openAttachment(ZIP, async () => zip, { t, win: { open: vi.fn() }, show });
    expect(show).not.toHaveBeenCalled();
    expect(saved).toEqual(['fotos.zip']);
  });

  it('and in the installed app, to the device’s Downloads', async () => {
    const invoke = vi.fn(async () => ({ path: 'Download/fotos.zip' }));
    const zip = { filename: 'fotos.zip', content_type: 'application/zip', content_base64: btoa('PK') };
    await openAttachment(ZIP, async () => zip, { t, win: { __TAURI__: { core: { invoke } } }, show: vi.fn() });
    expect(invoke).toHaveBeenCalledWith('save_download', { name: 'fotos.zip', dataBase64: zip.content_base64 });
  });

  it('rejects with why when the file could not be brought, showing nothing', async () => {
    const gone = Object.assign(new Error('This email is no longer in the mailbox.'), { code: 'email_inbox.attachment_gone' });
    const show = vi.fn();
    await expect(openAttachment(FILE, async () => Promise.reject(gone), { t, show })).rejects.toBe(gone);
    expect(show).not.toHaveBeenCalled();
  });

  it('tells the shell’s guard, in the tap itself, that it started an action: its quick repeat brings no second file', () => {
    void openAttachment(ZIP, () => new Promise(() => undefined), { t, show: vi.fn() });
    expect(mocks.tapStartedAnAction).toHaveBeenCalledOnce();
    void openAttachment(FILE, () => new Promise(() => undefined), { t, show: vi.fn() });
    expect(mocks.tapStartedAnAction).toHaveBeenCalledTimes(2);
  });
});
