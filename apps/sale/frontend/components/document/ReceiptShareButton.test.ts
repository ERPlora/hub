// «Share» in the footer of a sale's document window, while Sales' «Share the receipt» setting is on: the receipt as a
// PDF (`sale.sale.pdf`), handed to the device's share menu, or downloaded where the device cannot share files. Its icon
// alone, with its name as `aria-label` and title; while the PDF is made it waits, and a PDF the server refuses says why.
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { flush, mountSale } from '../../__tests__/mount-sale';
import type { SettingsOut } from '../../../../../frontend/generated/operation-types/sale';
import ReceiptShareButton from './ReceiptShareButton.vue';

const PDF = { filename: 'T-2026-0007.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 receipt') };

type ShareData = { files: File[] };

function aShareMenu() {
  const share = vi.fn<(data: ShareData) => Promise<void>>(async () => undefined);
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
  return share;
}

afterEach(() => {
  delete (navigator as { share?: unknown }).share;
  delete (navigator as { canShare?: unknown }).canShare;
  vi.restoreAllMocks();
});

async function setup(share: boolean | null, props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountSale(ReceiptShareButton, { props: { saleId: 's1', duplicate: true, ...props }, locale });
  await m.live();
  if (share !== null) {
    await m.result('sale.pos_settings.get', { enable_receipt_share: share, updated_at: null } as Partial<SettingsOut>);
  }
  const button = () => m.find('sale-document-share');
  const enabled = () => !(button().element as HTMLElement & { disabled?: boolean }).disabled;
  const pdfCalls = () => m.sent().filter((call) => call.path === '/api/sale/sales/pdf');
  return { ...m, button, enabled, pdfCalls };
}

describe('ReceiptShareButton', () => {
  it('is not there while the setting is off, nor before the settings arrive', async () => {
    expect((await setup(null)).button().exists()).toBe(false);
    expect((await setup(false)).button().exists()).toBe(false);
  });

  it('with the setting on, is its icon alone, named «Share» for a screen reader and as its title', async () => {
    const en = await setup(true);
    expect(en.button().attributes('aria-label')).toBe('Share');
    expect(en.button().attributes('title')).toBe('Share');
    expect(en.button().text()).toBe('');
    expect(en.button().find('[slot="icon-only"]').exists()).toBe(true);
    const es = await setup(true, {}, 'es');
    expect(es.button().attributes('aria-label')).toBe('Compartir');
  });

  it('asks for the receipt’s PDF and hands it to the share menu under its number', async () => {
    const share = aShareMenu();
    const s = await setup(true);
    s.answer(200, PDF);

    await s.button().trigger('click');
    await flush();

    expect(s.pdfCalls()).toEqual([{ method: 'GET', path: '/api/sale/sales/pdf', query: { sale_id: 's1', duplicate: 'true' }, body: undefined }]);
    const files = share.mock.calls.map(([data]) => data.files.map((file) => [file.name, file.type]));
    expect(files).toEqual([[['T-2026-0007.pdf', 'application/pdf']]]);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('the till’s first paper after charging is shared as the original', async () => {
    aShareMenu();
    const s = await setup(true, { duplicate: false });
    s.answer(200, PDF);

    await s.button().trigger('click');
    await flush();

    expect(s.pdfCalls().map((call) => call.query)).toEqual([{ sale_id: 's1', duplicate: 'false' }]);
  });

  it('waits while the PDF is made: off, with a spinner in place of its icon', async () => {
    aShareMenu();
    const s = await setup(true);
    let made: (response: Response) => void = () => {};
    s.net.onApi(() => new Promise<Response>((resolve) => (made = resolve)));

    await s.button().trigger('click');
    await flush();
    expect(s.enabled()).toBe(false);
    expect(s.button().find('ion-spinner').exists()).toBe(true);

    made(Response.json(PDF));
    await flush();
    expect(s.enabled()).toBe(true);
    expect(s.button().find('ion-spinner').exists()).toBe(false);
  });

  it('a PDF the server refuses says why, in the person’s language', async () => {
    const s = await setup(true, {}, 'es');
    s.answer(409, {
      error: { code: 'sale.document_pending', message: 'Su documento fiscal sigue pendiente: abre la venta para emitirlo.' },
    });

    await s.button().trigger('click');
    await flush();

    expect(toastError).toHaveBeenCalledExactlyOnceWith(
      'No se ha podido compartir el tique: Su documento fiscal sigue pendiente: abre la venta para emitirlo.',
    );
    expect(s.enabled()).toBe(true);
  });
});
