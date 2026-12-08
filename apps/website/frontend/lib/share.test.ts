// What the website's «Share and QR» shares (WEBSITE-F09): its address, with why it opens the app on the owner's own
// device and, while the site is not online, why it opens the sign-in; with a catalog on the page, a second address and
// QR that open it right at the catalog. Its QR files are saved by the Hub: the browser's downloads, or the installed
// app's, which says where.
import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, insideTheAppSaving, outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { websiteShare } from './share';

vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), toastSuccess: vi.fn() }));

const URL = 'https://pepe.erplora.com/';
const t = (key: string) => `«${key}»`;

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
  vi.mocked(toastSuccess).mockReset();
});

describe('websiteShare', () => {
  it('shares the website’s address and its QR, titled for the website', () => {
    const share = websiteShare(t, { url: URL, isLive: true, catalog: false });
    expect(share.title).toBe('«website.share.title»');
    expect(share.targets).toEqual([
      {
        testid: 'website-share',
        url: URL,
        label: '«website.share.url»',
        alt: '«website.share.qr»',
        qr: { png: '/api/website/qr?format=png', svg: '/api/website/qr?format=svg' },
        notes: [{ testid: 'website-share-signed-in', text: '«website.share.signedIn»' }],
      },
    ]);
  });

  it('while the site is not online, warns first that the address opens the sign-in', () => {
    const [page] = websiteShare(t, { url: URL, isLive: false, catalog: false }).targets;
    expect(page.notes).toEqual([
      { testid: 'website-share-not-live', text: '«website.share.notLive»', warning: true },
      { testid: 'website-share-signed-in', text: '«website.share.signedIn»' },
    ]);
  });

  it('with a catalog, a second address and QR open the page right at it', () => {
    const targets = websiteShare(t, { url: URL, isLive: true, catalog: true }).targets;
    expect(targets.map((one) => one.testid)).toEqual(['website-share', 'website-share-catalog']);
    expect(targets[1]).toEqual({
      testid: 'website-share-catalog',
      url: `${URL}#catalog`,
      label: '«website.share.catalog.url»',
      alt: '«website.share.catalog.qr»',
      qr: { png: '/api/website/qr?format=png&target=catalog', svg: '/api/website/qr?format=svg&target=catalog' },
      notes: [{ testid: 'website-share-catalog-hint', text: '«website.share.catalog.hint»' }],
    });
  });

  it('in the browser, a QR goes to its downloads under its name', async () => {
    const saved = browserDownloads();
    const blob = new Blob(['<svg/>'], { type: 'image/svg+xml' });
    expect(await websiteShare(t, { url: URL, isLive: true, catalog: false }).save('website-qr-pepe.svg', blob)).toBe(true);
    expect(saved.map((one) => one.name)).toEqual(['website-qr-pepe.svg']);
  });

  it('inside the installed app, a QR goes to the app’s Downloads, which says where (hub#1041)', async () => {
    const invoke = insideTheAppSaving({ path: 'Download/website-qr-pepe.png' });
    const blob = new Blob([new Uint8Array([0x89, 0x50])], { type: 'image/png' });
    await websiteShare(t, { url: URL, isLive: true, catalog: false }).save('website-qr-pepe.png', blob);
    expect(invoke).toHaveBeenCalledWith('save_download', { name: 'website-qr-pepe.png', dataBase64: btoa('\x89\x50') });
    expect(toastSuccess).toHaveBeenCalled();
  });
});
