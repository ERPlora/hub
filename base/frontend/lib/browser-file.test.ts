// A file a page holds or brings, in a browser: what it shows by itself opens in a new tab, opened at the tap (one opened
// after the wait is what a popup blocker stops) and pointed at the file once it came; anything else is saved through a
// temporary link. No Ionic, no shell: the chat page's light bundle uses it too.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { openInBrowser, saveInBrowser, viewable } from './browser-file';

const PDF = { filename: 'presupuesto.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.4') };
const ZIP = { filename: 'fotos.zip', content_type: 'application/zip', content_base64: btoa('PK') };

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

describe('saveInBrowser', () => {
  it('saves through a temporary link on an object URL, never added to the page', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/9');
    const revoked = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    saveInBrowser('fotos.zip', new Blob(['PK']));
    expect(clicked.map((link) => [link.href, link.download, link.isConnected])).toEqual([['blob:hub/9', 'fotos.zip', false]]);
    expect(revoked).toHaveBeenCalledWith('blob:hub/9');
  });
});

describe('openInBrowser', () => {
  it('opens a PDF in the tab it opened at the tap, once the file came', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/1');
    const { tab, win } = fakeWindow();
    await openInBrowser({ name: 'presupuesto.pdf', content_type: 'application/pdf' }, async () => PDF, win);
    expect(win.open).toHaveBeenCalledWith('', '_blank');
    expect(tab.location.href).toBe('blob:hub/1');
  });

  it('saves a file a browser cannot show, without opening a tab', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/2');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { win } = fakeWindow();
    await openInBrowser({ name: 'fotos.zip', content_type: 'application/zip' }, async () => ZIP, win);
    expect(win.open).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('closes the tab it opened and says why when the file could not be brought', async () => {
    const { tab, win } = fakeWindow();
    const gone = new Error('This file is no longer available.');
    await expect(
      openInBrowser({ name: 'presupuesto.pdf', content_type: 'application/pdf' }, async () => Promise.reject(gone), win),
    ).rejects.toBe(gone);
    expect(tab.close).toHaveBeenCalled();
  });
});
