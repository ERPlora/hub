// The document window offers to share the receipt (SALE-F44) while Sales' «Share the receipt» setting is on: its icon
// alone beside «Print», in one row, also on a device that leaves the receipt to the main till; the till's first paper
// after charging is shared as the original, every share from Sales as a duplicate.
import { describe, expect, it, vi } from 'vitest';

import { flush, type MountOptions, mountSale } from '../../__tests__/mount-sale';
import { RECEIPTS_HERE, withPrinting } from '../../__tests__/main-till';
import { LETTERHEAD, saleOut, SETTINGS } from './__tests__/fixtures';
import DocumentModal from './DocumentModal.vue';

vi.mock('../../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

async function setup(share: boolean, props: Record<string, unknown> = {}, options: MountOptions = {}) {
  const m = await mountSale(DocumentModal, { props: { open: true, saleId: 's1', ...props }, ...options });
  await m.live();
  await m.result('sale.sale.get', saleOut());
  await m.result('sale.pos_settings.get', { ...SETTINGS, enable_receipt_share: share, updated_at: null });
  await m.result('sale.letterhead.get', LETTERHEAD);
  const shareButton = () => m.find('sale-document-share');
  return { ...m, shareButton };
}

describe('DocumentModal: share the receipt', () => {
  it('with the setting on, offers «Share» beside «Print», in the same row of the footer', async () => {
    const s = await setup(true);
    const row = s.shareButton().element.parentElement;
    expect(row?.classList.contains('ep-paper-modal__actions')).toBe(true);
    expect(row?.querySelector('[data-testid="sale-document-print"]')).not.toBeNull();
    expect(s.shareButton().attributes('aria-label')).toBe('Share');
  });

  it('with the setting off, there is only «Print»', async () => {
    const s = await setup(false);
    expect(s.shareButton().exists()).toBe(false);
    expect(s.find('sale-document-print').exists()).toBe(true);
  });

  it('on a device that leaves the receipt to the main till, it still shares it, above the note', async () => {
    const s = await setup(true, {}, { session: withPrinting() });
    await s.result(RECEIPTS_HERE, { allowed: false });
    expect(s.find('sale-document-print').exists()).toBe(false);
    expect(s.shareButton().exists()).toBe(true);
    expect(s.find('sale-document-print-elsewhere').exists()).toBe(true);
  });

  it('shares the receipt the window shows: from Sales a duplicate, the till’s first paper the original', async () => {
    for (const [duplicate, sent] of [
      [true, 'true'],
      [false, 'false'],
    ] as const) {
      const s = await setup(true, { duplicate });
      s.answer(200, { filename: 'T-2026-0007.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF') });
      await s.shareButton().trigger('click');
      await flush();
      const asked = s.sent().filter((call) => call.path === '/api/sale/sales/pdf');
      expect(asked.map((call) => call.query)).toEqual([{ sale_id: 's1', duplicate: sent }]);
    }
  });

  it('closed, it follows no settings and offers nothing', async () => {
    const s = await setup(true);
    await s.wrapper.setProps({ open: false });
    await s.clock.advance(2000);
    await flush();
    expect(s.shareButton().exists()).toBe(false);
    expect(s.params('sale.pos_settings.get')).toEqual([]);
  });
});
