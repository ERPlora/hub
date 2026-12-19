// A file the page holds, shared through the device's own share menu (WhatsApp, email…): the browser's where it can
// share files, the installed app's (`share_file`) inside the app; where neither can (a computer's browser without the
// menu, an app older than the command or on a system without one), saved like any download. Closing the menu without
// choosing is the person's choice, not a failure.
import { tapStartedAnAction, toastError, toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, insideTheAppAnswering, keyText as t, outOfTheApp } from '../__tests__/app-download';
import { shareFile } from './share-file';

vi.mock('@erplora/ui/shell', async (importOriginal) => (await import('../__tests__/toast-spies')).shellWithTapSpy(importOriginal));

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
    expect(toastError).not.toHaveBeenCalled();
  });

  it('closing the menu without choosing is not a failure: nothing is said and nothing is saved', async () => {
    const saved = browserDownloads();
    aShareMenu(async () => Promise.reject(new DOMException('Share canceled', 'AbortError')));

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(saved).toEqual([]);
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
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

    expect(tapStartedAnAction).toHaveBeenCalledOnce();
    expect(vi.mocked(tapStartedAnAction).mock.invocationCallOrder[0]).toBeLessThan(menu.share.mock.invocationCallOrder[0]);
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

  it.each([
    ['a system with no share menu the app opens (Linux, macOS)', 'share_unavailable'],
    ['an app older than the command, by its ACL', 'share_file not allowed'],
    ['an app older than the command, by its commands', 'Command share_file not found'],
  ])('inside the installed app, %s saves it in Downloads and says where', async (_, refusal) => {
    const saved = browserDownloads();
    const menu = aShareMenu(async () => undefined);
    const invoke = insideTheAppAnswering({ share_file: refusal, save_download: { path: 'Download/T-2026-0007.pdf' } });

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(menu.share).not.toHaveBeenCalled();
    expect(invoke.mock.calls.map(([command]) => command)).toEqual(['share_file', 'save_download']);
    expect(invoke).toHaveBeenLastCalledWith('save_download', { name: 'T-2026-0007.pdf', dataBase64: btoa('%PDF-1.7 receipt') });
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('base.download.savedTo {"path":"Download/T-2026-0007.pdf"}');
    expect(toastError).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it('inside the installed app, a refused save says why and resolves false', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    insideTheAppAnswering({ share_file: 'share_unavailable', save_download: 'downloads_unreachable' });

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(false);

    expect(toastError).toHaveBeenCalledExactlyOnceWith('base.download.refusal.unreachable');
  });
});

describe('shareFile inside the installed app that shares files', () => {
  it('opens the system’s share menu through the app with the file’s name and bytes, never the webview’s', async () => {
    const saved = browserDownloads();
    const menu = aShareMenu(async () => undefined);
    const invoke = insideTheAppAnswering({ share_file: { outcome: 'shared' } });

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(invoke).toHaveBeenCalledExactlyOnceWith('share_file', { name: 'T-2026-0007.pdf', dataBase64: btoa('%PDF-1.7 receipt') });
    expect(menu.share).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it.each(['shared', 'dismissed', 'opened'])('the menu closing as «%s» is done: nothing is said and nothing is saved', async (outcome) => {
    const invoke = insideTheAppAnswering({ share_file: { outcome } });

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).resolves.toBe(true);

    expect(invoke.mock.calls.map(([command]) => command)).toEqual(['share_file']);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a menu the app could not open fails with why in the person’s words, and saves nothing', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const invoke = insideTheAppAnswering({ share_file: 'share_failed: no activity handles ACTION_SEND' });

    await expect(shareFile('T-2026-0007.pdf', PDF(), t)).rejects.toThrow(new Error('base.share.menuNotOpened'));

    expect(invoke.mock.calls.map(([command]) => command)).toEqual(['share_file']);
    expect(logged).toHaveBeenCalledWith('hub: share_file failed', 'share_failed: no activity handles ACTION_SEND');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('tells the shell’s guard that the tap started an action, before the app is asked', async () => {
    const invoke = insideTheAppAnswering({ share_file: { outcome: 'shared' } });

    const shared = shareFile('T-2026-0007.pdf', PDF(), t);
    expect(tapStartedAnAction).toHaveBeenCalledOnce();
    await shared;

    expect(vi.mocked(tapStartedAnAction).mock.invocationCallOrder[0]).toBeLessThan(invoke.mock.invocationCallOrder[0]);
  });
});
