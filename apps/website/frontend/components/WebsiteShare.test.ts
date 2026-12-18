// WebsiteShare (WEBSITE-F09): the button of one of the website's QR codes, which opens the window every QR of the Hub
// opens with its card (`website.qr.cards`), its link to copy and its image as PNG or SVG. «Share and QR» is the
// website's, its icon alone; «Catalog QR», the one that opens the website right at its catalog, says which it is.
import { describe, expect, it } from 'vitest';

import { accessibleName, flush } from '../../../../base/frontend/__tests__/mount-base';
import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';
import { mountWebsite } from '../__tests__/mount-website';
import WebsiteShare from './WebsiteShare.vue';

const URL = 'https://a.erplora.com/';
const QR = '/api/website/qr';

async function share(target: 'page' | 'catalog', locale: 'en' | 'es' = 'en') {
  const m = await mountWebsite(WebsiteShare, { props: { target, url: URL }, locale });
  const button = () => m.wrapper.get(`[data-testid="${target === 'page' ? 'website-share' : 'website-share-catalog'}"]`);
  const open = async () => {
    await button().trigger('click');
    await flush();
  };
  return { ...m, button, open, qrWindow: () => m.wrapper.findComponent(QrCardsWindow) };
}

describe('WebsiteShare', () => {
  it('«Share and QR» is its icon alone and opens the window of the website\'s card, its link and its image', async () => {
    const s = await share('page');
    expect(iconOnly(s.button())).toEqual(iconOnlyNamed('Share and QR'));
    expect(s.qrWindow().props('open')).toBe(false);
    await s.open();
    expect(s.qrWindow().props()).toMatchObject({
      open: true,
      source: 'website.qr.cards',
      params: { target: 'page' },
      title: 'QR code of your website',
      testid: 'website-share',
    });
    expect(s.wrapper.findComponent(QrShareActions).props()).toEqual({
      url: URL,
      qr: { png: `${QR}?format=png&target=page`, svg: `${QR}?format=svg&target=page` },
      testid: 'website-share',
    });
  });

  it('«Catalog QR» says which it is and opens the window of the catalog\'s card, its link and its image', async () => {
    const s = await share('catalog');
    expect([s.button().text(), accessibleName(s.button().element), s.button().attributes('title')]).toEqual([
      'Catalog QR',
      'Catalog QR',
      'Catalog QR',
    ]);
    await s.open();
    expect(s.qrWindow().props()).toMatchObject({
      open: true,
      source: 'website.qr.cards',
      params: { target: 'catalog' },
      title: 'QR code of your catalog',
      testid: 'website-share-catalog',
    });
    expect(s.wrapper.findComponent(QrShareActions).props()).toEqual({
      url: `${URL}#catalog`,
      qr: { png: `${QR}?format=png&target=catalog`, svg: `${QR}?format=svg&target=catalog` },
      testid: 'website-share-catalog',
    });
  });

  it('speaks Spanish', async () => {
    expect(iconOnly((await share('page', 'es')).button())).toEqual(iconOnlyNamed('Compartir y QR'));
    const catalog = await share('catalog', 'es');
    expect([catalog.button().text(), accessibleName(catalog.button().element)]).toEqual(['QR del catálogo', 'QR del catálogo']);
    await catalog.open();
    expect(catalog.qrWindow().props('title')).toBe('Código QR de tu catálogo');
  });
});
