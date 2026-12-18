// A file the page holds, shared through the device's own share menu (WhatsApp, email…) where the browser can share
// files; where it cannot (a computer's browser without the menu, the installed app's webview), saved like any download.
// Closing the menu without choosing is the person's choice, not a failure.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, insideTheAppSaving, keyText as t, outOfTheApp } from '../__tests__/app-download';
import { shareFile } from './share-file';

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(async () => undefined),
  toastError: vi.fn(async () => undefined),
  tapStartedAnAction: vi.fn(),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  toastSuccess: mocks.toastSuccess,
  toastError: mocks.toastError,
  tapStartedAnAction: mocks.tapStartedAnAction,
}));

type ShareData = { files?: File[] };

/** The browser's share menu from now on: `canShare` says whether it takes the files, `share` how the person answers. */
function aShareMenu(share: (data: ShareData) => Promise<void>, canShare: (data: ShareData) => boolean = () => true) {
  const menu = { share: vi.fn(share), canShare: vi.fn(canShare) };
  Object.defineProperty(navigator, 'share', { configurable: true, value: menu.share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: menu.canShare });
  return menu;
}

function noShareMenu(): void {
  delete (navigator as { share?: unknown }).share;
  delete (navigator as { canShare?: unknown }).canShare;
}

const PDF = () => new Blob(['%PDF-1.7 receipt'], { type: 'application/pdf' });

afterEach(() => {
  noShareMenu();
  outOfTheApp();
  vi.restoreAllMocks();
  mocks.toastSuccess.mockClear();
  mocks.toastError.mockClear();
  mocks.tapStartedAnAction.mockClear();
});

describe('shareFile in a browser that shares files', () => {
  it('opens the share menu with the file under its own name, and saves nothing', async () => {
    const saved = browserDownloads();
    const menu = aShareMenu(async () => undefined);

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(menu.share).toHaveBeenCalledOnce();
    const [files] = menu.share.mock.calls.map(([data]) => data.files ?? []);
    expect(files.map((file) => [file.name, file.type])).toEqual([['T-2026-0007.pdf', 'application/pdf']]);
    expect(await files[0].text()).toBe('%PDF-1.7 receipt');
    expect(menu.canShare.mock.calls[0][0].files?.[0]).toBe(files[0]);
    expect(saved).toEqual([]);
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('closing the menu without choosing is not a failure: nothing is said and nothing is saved', async () => {
    const saved = browserDownloads();
    aShareMenu(async () => Promise.reject(new DOMException('Share canceled', 'AbortError')));

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(saved).toEqual([]);
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('a menu the browser refuses to open (the tap’s moment passed while the file was made) saves the file instead', async () => {
    const saved = browserDownloads();
    aShareMenu(async () => Promise.reject(new DOMException('Must be handling a user gesture', 'NotAllowedError')));

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(saved.map((one) => one.name)).toEqual(['T-2026-0007.pdf']);
  });

  it('tells the shell’s guard that the tap started an action, before the menu opens', () => {
    const menu = aShareMenu(async () => undefined);

    void shareFile('T-2026-0007.pdf', PDF(), t);

    expect(mocks.tapStartedAnAction).toHaveBeenCalledOnce();
    expect(mocks.tapStartedAnAction.mock.invocationCallOrder[0]).toBeLessThan(menu.share.mock.invocationCallOrder[0]);
  });
});

describe('shareFile where files cannot be shared', () => {
  it('a browser with no share menu saves the file', async () => {
    const saved = browserDownloads();

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(saved.map((one) => [one.name, one.blob.type])).toEqual([['T-2026-0007.pdf', 'application/pdf']]);
  });

  it('a share menu that does not take files saves the file and never opens', async () => {
    const saved = browserDownloads();
    const menu = aShareMenu(async () => undefined, () => false);

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(menu.share).not.toHaveBeenCalled();
    expect(saved.map((one) => one.name)).toEqual(['T-2026-0007.pdf']);
  });

  it('inside the installed app the app saves it in Downloads and says where, even if its webview has a share menu', async () => {
    const saved = browserDownloads();
    const menu = aShareMenu(async () => undefined);
    const invoke = insideTheAppSaving({ path: 'Download/T-2026-0007.pdf' });

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(menu.share).not.toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith('save_download', expect.objectContaining({ name: 'T-2026-0007.pdf' }));
    expect(mocks.toastSuccess).toHaveBeenCalledWith('base.download.savedTo {"path":"Download/T-2026-0007.pdf"}');
    expect(saved).toEqual([]);
  });

  it('inside the installed app, a refused save says why and resolves false', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    insideTheAppSaving('downloads_unreachable');

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(false);

    expect(mocks.toastError).toHaveBeenCalledWith('base.download.refusal.unreachable');
  });
});
