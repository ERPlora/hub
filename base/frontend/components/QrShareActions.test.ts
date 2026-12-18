// QrShareActions: what a QR window adds for a public address, after its three buttons: «Copy link» copies the address
// as it is (its icon alone) and «PNG» and «SVG» download the QR as the image file the screen's route serves, under the
// name the server gives it. A copy or a download that fails says so.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, outOfTheAppAfterEach } from '../__tests__/app-download';
import { iconOnly, iconOnlyNamed } from '../__tests__/icon-only';
import { accessibleName, flush, mountBase } from '../__tests__/mount-base';
import QrShareActions from './QrShareActions.vue';

const ADDRESS = 'https://pepe.erplora.com/p/pepe/menu';
const QR = { png: '/api/combo/qr?format=png', svg: '/api/combo/qr?format=svg' };

outOfTheAppAfterEach();
afterEach(() => vi.unstubAllGlobals());

/** The hub's answer to the QR's route: the image, as an attachment with its name. */
function servesTheQr() {
  const fetch = vi.fn(async (url: string) => {
    const format = new URL(url, 'https://pepe.erplora.com').searchParams.get('format');
    const headers = {
      'Content-Type': format === 'png' ? 'image/png' : 'image/svg+xml',
      'Content-Disposition': `attachment; filename="menu-qr-pepe.${format}"`,
    };
    return new Response(format === 'png' ? new Uint8Array([0x89, 0x50]) : '<svg/>', { headers });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function clipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

async function actions(locale: 'en' | 'es' = 'en') {
  const m = await mountBase(QrShareActions, { props: { url: ADDRESS, qr: QR, testid: 'menus-qr' }, locale });
  return { ...m, part: (name: string) => m.find(`menus-qr-${name}`) };
}

describe('QrShareActions', () => {
  it('«Copy link» is its icon alone and «PNG» and «SVG» say their format', async () => {
    const s = await actions();
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copy link'));
    expect([s.part('png').text(), accessibleName(s.part('png').element), s.part('png').attributes('title')]).toEqual([
      'PNG',
      'Download the QR as PNG',
      'Download the QR as PNG',
    ]);
    expect([s.part('svg').text(), accessibleName(s.part('svg').element)]).toEqual(['SVG', 'Download the QR as SVG']);
  });

  it('copies the address and says so', async () => {
    const writeText = vi.fn(async () => {});
    clipboard(writeText);
    const s = await actions();
    await s.part('copy').trigger('click');
    await flush();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(ADDRESS);
    expect(toastSuccess).toHaveBeenCalledWith('Link copied');
  });

  it('a device that does not let it copy says so', async () => {
    clipboard(async () => Promise.reject(new Error('denied')));
    const s = await actions();
    await s.part('copy').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('The link could not be copied.');
  });

  it('downloads the QR as a PNG or an SVG under the name the server gives it', async () => {
    const fetch = servesTheQr();
    const saved = browserDownloads();
    const s = await actions();
    await s.part('png').trigger('click');
    await flush();
    await s.part('svg').trigger('click');
    await flush();
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([QR.png, QR.svg]);
    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([
      ['menu-qr-pepe.png', 'image/png'],
      ['menu-qr-pepe.svg', 'image/svg+xml'],
    ]);
  });

  it('a QR that does not come says so', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const s = await actions();
    await s.part('png').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('The QR could not be downloaded.');
  });

  it('speaks Spanish', async () => {
    const s = await actions('es');
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copiar enlace'));
    expect(accessibleName(s.part('png').element)).toBe('Descargar el QR en PNG');
    expect(s.part('svg').attributes('title')).toBe('Descargar el QR en SVG');
  });
});
