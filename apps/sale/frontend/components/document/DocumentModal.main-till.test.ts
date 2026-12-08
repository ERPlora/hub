// The window of a sale's document on a device Printing leaves the bill and the receipt off (PRINTING-F26; SALE-F29):
// no print button, a note that they print at the main till instead; and Printing's refusal, if a print still gets
// there, is said as it is and the device prints nothing.
import { toastError } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { flush, mountSale } from '../../__tests__/mount-sale';
import { AT_THE_MAIN_TILL, RECEIPTS_HERE, REFUSED_HERE, withPrinting } from '../../__tests__/main-till';
import { printPaper } from '../../../../../base/frontend/lib/print';
import { LETTERHEAD, saleOut, SETTINGS } from './__tests__/fixtures';
import DocumentModal from './DocumentModal.vue';

vi.mock('../../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

beforeEach(() => {
  vi.mocked(printPaper).mockReset();
});

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountSale(DocumentModal, { props: { open: true, saleId: 's1' }, session: withPrinting(), locale });
  await m.live();
  await m.result('sale.sale.get', saleOut());
  await m.result('sale.pos_settings.get', { ...SETTINGS, updated_at: null });
  await m.result('sale.letterhead.get', LETTERHEAD);
  return m;
}

describe('DocumentModal on a device that is not the main till', () => {
  it('has no print button and says the bill and the receipt print at the main till', async () => {
    const s = await setup('es');
    expect(s.find('sale-document-print').exists()).toBe(true);
    expect(s.find('sale-document-print-elsewhere').exists()).toBe(false);
    await s.result(RECEIPTS_HERE, { allowed: false });
    expect(s.find('sale-document-print').exists()).toBe(false);
    expect(s.find('sale-document-print-elsewhere').text()).toBe(
      'Este dispositivo no imprime la cuenta ni el tique: se imprimen en la caja principal.',
    );
  });

  it('a print Printing refuses there says why and the device prints nothing', async () => {
    const s = await setup();
    s.answer(409, REFUSED_HERE);
    await s.find('sale-document-print').trigger('click');
    await flush();
    expect(printPaper).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledExactlyOnceWith(AT_THE_MAIN_TILL);
  });
});
