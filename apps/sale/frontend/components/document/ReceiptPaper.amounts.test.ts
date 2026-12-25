// The amount of each line of the ticket on the screen, as the printed paper says it: in the prices' mode of the sale,
// so with prices without VAT (SALE-F34) each line says its base and the lines add up to the subtotal, the VAT under it.
import { describe, expect, it } from 'vitest';

import { mountSale } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import { LETTERHEAD, saleOut } from './__tests__/fixtures';
import ReceiptPaper from './ReceiptPaper.vue';

async function amounts(sale = saleOut()) {
  const m = await mountSale(ReceiptPaper, { props: { letterhead: LETTERHEAD, sale }, locale: 'es' });
  return m.wrapper.findAll('[data-testid="sale-receipt-line"] .sale-receipt__num').map((cell) => plain(cell.text()));
}

describe('ReceiptPaper amounts', () => {
  it('with prices without VAT, each line says its amount without VAT, as its quantity and price make it', async () => {
    const lines = saleOut().lines.map((line) => ({ ...line, unit_price: line.net_amount, line_total: line.net_amount + line.tax_amount }));
    const sale = saleOut({ tax_included: false, lines });
    expect(await amounts(sale)).toEqual(['2,73 €', '0,00 €', '8,63 €']);
  });

  it('with prices with VAT, each line says its amount with it, as it was charged', async () => {
    expect(await amounts()).toEqual(['3,00 €', '0,00 €', '9,50 €']);
  });
});
