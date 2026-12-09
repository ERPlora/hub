// «Bill» on a device Printing leaves the bill and the receipt off (PRINTING-F26; SALE-F21): the bill still shows, with no
// printer to press and a note that it prints at the main till; Printing's refusal, if a print still gets there, is said
// as it is, the device prints nothing and the check is not noted as asked for.
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { click, mountSale, settle } from '../../__tests__/mount-sale';
import { AT_THE_MAIN_TILL, RECEIPTS_HERE, REFUSED_HERE, withPrinting } from '../../__tests__/main-till';
import { printPaper } from '../../../../../base/frontend/lib/print';
import { line, order, preview } from './__tests__/fixtures';
import PrebillModal from './PrebillModal.vue';

vi.mock('../../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

afterEach(() => {
  vi.mocked(printPaper).mockReset();
});

const CHECK = order({ label: 'Table 4', lines: [line({ id: 'l1', name: 'Steak' })] });
const BUSINESS = { sale_id: null, name: 'Casa Pepe S.L.', tax_id: 'B12345674', lines: ['Calle Mayor 1'] };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountSale({ setup: () => () => h(PrebillModal, { open: true, order: CHECK, customerName: null }) }, {
    session: withPrinting(),
    locale,
  });
  await settle();
  await m.live();
  await m.result('sale.letterhead.get', BUSINESS);
  await m.result('sale.checkout.preview', preview());
  return m;
}

describe('PrebillModal on a device that is not the main till', () => {
  it('shows the bill with no printer to press and says it prints at the main till', async () => {
    const m = await setup('es');
    expect(m.find('pos-prebill-print').exists()).toBe(true);
    await m.result(RECEIPTS_HERE, { allowed: false });
    expect(m.find('pos-prebill-paper').exists()).toBe(true);
    expect(m.find('pos-prebill-print').exists()).toBe(false);
    expect(m.find('pos-prebill-print-elsewhere').text()).toBe(
      'Este dispositivo no imprime la cuenta ni el tique: se imprimen en la caja principal.',
    );
  });

  it('a bill Printing refuses there says why, prints nothing and is not noted', async () => {
    const m = await setup();
    m.answer(409, REFUSED_HERE);
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(printPaper).not.toHaveBeenCalled();
    expect(m.sent().filter((call) => call.path === '/api/sale/orders/note_bill')).toEqual([]);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(AT_THE_MAIN_TILL);
  });
});
