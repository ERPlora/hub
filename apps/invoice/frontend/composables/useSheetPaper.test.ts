import { describe, expect, it } from 'vitest';

import { business, EMPLOYEE, mountComposable } from '../__tests__/mount-invoice';
import { useDocumentLines } from './useDocumentLines';
import { useSheetPaper } from './useSheetPaper';

async function setup(session = EMPLOYEE) {
  let paper!: ReturnType<typeof useSheetPaper>;
  let lines!: ReturnType<typeof useDocumentLines>;
  const m = await mountComposable(
    () => {
      lines = useDocumentLines();
      paper = useSheetPaper(lines);
    },
    { session },
  );
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  return { ...m, paper, lines };
}

describe('useSheetPaper', () => {
  it('is issued by the business’s legal name, or its name until the issuer is set up', async () => {
    const m = await setup();
    expect(m.paper.brand.value).toBe('Peluquería Ana');
    await m.result('invoice.issuer.get', { configured: true, legal_name: 'Peluquería Ana SL', tax_id: 'B12345674', address_line: 'Calle Mayor 1' });
    expect(m.paper.brand.value).toBe('Peluquería Ana SL');
    expect(m.paper.issuer.value?.tax_id).toBe('B12345674');
  });

  it('whoever does not see the invoices does not read the issuer', async () => {
    const m = await setup({ ...EMPLOYEE, permissions: ['invoice.view_quote', 'invoice.add_quote'] });
    expect(m.params('invoice.issuer.get')).toEqual([]);
    expect(m.paper.brand.value).toBe('Peluquería Ana');
  });

  it('adds up the rows as they are typed, and names the rate by the territory’s tax', async () => {
    const m = await setup();
    m.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Course', quantity: '2', price: '50', taxRate: '21' }];
    expect([m.paper.figures.value.base, m.paper.figures.value.total]).toEqual([10000, 12100]);
    expect(m.paper.rateLabel.value).toBe('Tax %');
    await m.result('tax.settings.get', { country_code: 'ES', region_code: null, regions: [], tax_kind: 'vat', updated_at: null });
    expect(m.paper.rateLabel.value).toBe('VAT %');
  });
});
