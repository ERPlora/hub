// What the menu's «Share and QR» shares (COMBO-F18): the menus' public page, its address to copy and its QR to download,
// a PNG to print or an SVG to scale, saved by the Hub: the browser's downloads, or the installed app's, which says where.
import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, insideTheAppSaving, outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { menuShare } from './share';

vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), toastSuccess: vi.fn() }));

const PAGE = 'https://pepe.erplora.com/p/pepe/menu';
const t = (key: string) => `«${key}»`;

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
  vi.mocked(toastSuccess).mockReset();
});

describe('menuShare', () => {
  it('shares the menus’ page and its QR', () => {
    expect(menuShare(t, PAGE).targets).toEqual([
      {
        testid: 'combo-share',
        url: PAGE,
        label: '«combo.share.url»',
        alt: '«combo.share.qr»',
        qr: { png: '/api/combo/qr?format=png', svg: '/api/combo/qr?format=svg' },
      },
    ]);
  });

  it('in the browser, a QR goes to its downloads under its name', async () => {
    const saved = browserDownloads();
    const blob = new Blob(['<svg/>'], { type: 'image/svg+xml' });
    expect(await menuShare(t, PAGE).save('menu-qr-pepe.svg', blob)).toBe(true);
    expect(saved.map((one) => one.name)).toEqual(['menu-qr-pepe.svg']);
  });

  it('inside the installed app, a QR goes to the app’s Downloads, which says where', async () => {
    const invoke = insideTheAppSaving({ path: 'Download/menu-qr-pepe.png' });
    const blob = new Blob([new Uint8Array([0x89, 0x50])], { type: 'image/png' });
    await menuShare(t, PAGE).save('menu-qr-pepe.png', blob);
    expect(invoke).toHaveBeenCalledWith('save_download', { name: 'menu-qr-pepe.png', dataBase64: btoa('\x89\x50') });
    expect(toastSuccess).toHaveBeenCalled();
  });
});
