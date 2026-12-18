// The common QR piece's asking: the read that gives the cards by its name and its params as a JSON object, the same
// for the page, the PDF and the receipt printer; the PDF downloads from a screen's own bar too.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';

import { browserDownloads, outOfTheAppAfterEach } from '../__tests__/app-download';
import { flush, mountBase } from '../__tests__/mount-base';
import { qrCardsAsked, qrCardsPage, useQrCardsPdf } from './qr-cards';

const FILE = { filename: 'Table QR codes.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 cards') };

outOfTheAppAfterEach();

describe('qrCardsAsked', () => {
  it('names the source and carries its params as a JSON object, none as an empty one', () => {
    expect(qrCardsAsked('online_order.qr_code.cards', { table_ids: ['t4'] })).toEqual({
      source: 'online_order.qr_code.cards',
      params: '{"table_ids":["t4"]}',
    });
    expect(qrCardsAsked('website.site.qr_card')).toEqual({ source: 'website.site.qr_card', params: '{}' });
  });
});

describe('qrCardsPage', () => {
  it('is the piece\'s page with what is asked in its query', () => {
    const url = new URL(qrCardsPage(qrCardsAsked('online_order.qr_code.cards', { table_ids: ['t4'] })), 'http://a.localhost');
    expect([url.pathname, Object.fromEntries(url.searchParams)]).toEqual([
      '/api/qr_cards/page',
      { source: 'online_order.qr_code.cards', params: '{"table_ids":["t4"]}' },
    ]);
  });
});

describe('useQrCardsPdf', () => {
  async function bar() {
    let pdf: ReturnType<typeof useQrCardsPdf> | undefined;
    const m = await mountBase(defineComponent(() => ((pdf = useQrCardsPdf()), () => null)));
    return { ...m, pdf: pdf! };
  }

  it('saves the PDF of the cards asked for', async () => {
    const s = await bar();
    s.answerBy({ '/api/qr_cards/pdf': [200, FILE] });
    const saved = browserDownloads();
    await s.pdf.download(qrCardsAsked('online_order.qr_code.cards'));
    await flush();
    const [asked] = s.net.api.filter(({ url }) => url.includes('/api/qr_cards/pdf'));
    expect(Object.fromEntries(new URL(asked.url, 'http://a.localhost').searchParams)).toEqual({
      source: 'online_order.qr_code.cards',
      params: '{}',
    });
    expect(saved.map((file) => file.name)).toEqual(['Table QR codes.pdf']);
  });

  it('a PDF that cannot be made says why', async () => {
    const s = await bar();
    s.answer(409, { error: { code: 'online_order.no_qr_codes', message: 'None of these tables has a QR yet: generate it first.' } });
    await s.pdf.download(qrCardsAsked('online_order.qr_code.cards'));
    await flush();
    expect(toastError).toHaveBeenCalledWith('The QR codes could not be downloaded: None of these tables has a QR yet: generate it first.');
  });
});
