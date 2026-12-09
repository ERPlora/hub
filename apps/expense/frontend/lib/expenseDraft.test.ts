import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { draftOf, expectedTotal, inputOf, notAsked, totalMismatch, unplacedErrors, withVat } from './expenseDraft';

const MONEY = { currency: 'EUR', decimals: 2 };

describe('expense drafts', () => {
  it('reads server cents as editable localized amounts', () => {
    const draft = draftOf(expenseDetail({ withholding_amount: 500, withholding_rate: '5.00' }), 'es', MONEY);
    expect(draft.vat_breakdown[0]).toEqual({ base: '100,00', rate: '21.00', tax: '21,00' });
    expect(draft.total).toBe('121,00');
    expect(draft.withholding_amount).toBe('5,00');
  });

  it('writes cents and nullable fields in the existing update shape', () => {
    const input = inputOf(draftOf(expenseDetail(), 'en', MONEY));
    expect(input).toMatchObject({
      id: 'e1', kind: 'invoice', supplier_name: 'Iberdrola', supplier_tax_id: 'A95758389', number: 'F-2026-12',
      issue_date: '2026-12-03', vat_breakdown: [{ base: 10000, rate: '21.00', tax: 2100 }], total: 12100,
      category: 'supplies', paid: false, due_date: '2026-12-20',
    });
  });

  it('clears an optional due date and category instead of sending empty wire values', () => {
    const draft = draftOf(expenseDetail(), 'en', MONEY);
    draft.paid = true;
    draft.category = '';
    expect(inputOf(draft)).toMatchObject({ due_date: null, category: null });
  });

  it('calculates bases plus VAT less withholding and notices a different total', () => {
    const draft = draftOf(expenseDetail({ withholding_amount: 500 }), 'en', MONEY);
    expect(expectedTotal(draft)).toBe(11600);
    expect(totalMismatch(draft)).toBe(true);
    draft.total = '116.00';
    expect(totalMismatch(draft)).toBe(false);
  });

  it('does not invent a sum warning for a receipt without VAT lines', () => {
    const draft = draftOf(expenseDetail({ kind: 'receipt', vat_breakdown: [] }), 'en', MONEY);
    expect(totalMismatch(draft)).toBe(false);
  });

  it('sends the VAT of a line left empty worked out from its base and rate, also at 0 %', () => {
    const draft = draftOf(expenseDetail({ vat_breakdown: [] }), 'es', MONEY);
    draft.vat_breakdown = [{ base: '9,67', rate: '0', tax: '' }, { base: '9,67', rate: '21', tax: ' ' }, { base: '10', rate: '5.5', tax: '0,50' }];
    draft.total = '31,87';
    expect(inputOf(draft, MONEY).vat_breakdown).toEqual([
      { base: 967, rate: '0', tax: 0 }, { base: 967, rate: '21', tax: 203 }, { base: 1000, rate: '5.5', tax: 50 },
    ]);
    expect(expectedTotal(draft, MONEY)).toBe(3187);
    expect(totalMismatch(draft, MONEY)).toBe(false);
  });

  it('leaves the VAT of a line empty when its base or rate cannot be read, for the server to point at it', () => {
    const draft = draftOf(expenseDetail({ vat_breakdown: [] }), 'en', MONEY);
    draft.vat_breakdown = [{ base: '', rate: '21', tax: '' }, { base: '10', rate: '', tax: '' }];
    expect(inputOf(draft, MONEY).vat_breakdown).toEqual([{ base: null, rate: '21', tax: null }, { base: 1000, rate: '', tax: null }]);
  });
});

describe('a VAT line being typed', () => {
  const ES = { locale: 'es', money: MONEY };
  const line = { base: '', rate: '21', tax: '' };

  it('works its VAT out as its base and rate change', () => {
    const based = withVat(line, { base: '9,67' }, ES);
    expect(based).toEqual({ base: '9,67', rate: '21', tax: '2,03' });
    expect(withVat(based, { rate: '0' }, ES)).toEqual({ base: '9,67', rate: '0', tax: '0,00' });
    expect(withVat(based, { base: '9,' }, ES).tax).not.toBe('2,03');
  });

  it('keeps a VAT typed by hand when its base or rate change after', () => {
    const typed = withVat(withVat(line, { base: '9,67' }, ES), { tax: '2,00' }, ES);
    expect(typed.tax).toBe('2,00');
    expect(withVat(typed, { base: '20' }, ES)).toEqual({ base: '20', rate: '21', tax: '2,00' });
    expect(withVat(typed, { rate: '10' }, ES).tax).toBe('2,00');
  });
});

describe('the refusals of a draft', () => {
  const draft = draftOf(expenseDetail(), 'en', MONEY);

  it('leaves to the form every refusal it shows beside a field', () => {
    const shown = {
      kind: 'k', supplier_name: 'a', supplier_tax_id: 'b', number: 'c', issue_date: 'd', category: 'e', vat_breakdown: 'f',
      'vat_breakdown.0.base': 'g', 'vat_breakdown.0.rate': 'h', 'vat_breakdown.0.tax': 'i', withholding_rate: 'j',
      withholding_amount: 'l', total: 'm', paid: 'n', due_date: 'o',
    };
    expect(unplacedErrors(shown, draft)).toEqual([]);
  });

  it('gives back the refusals no field of the form can show', () => {
    const refused = { supplier_name: 'Fill this in', 'vat_breakdown.3.tax': 'Enter a whole number.', __all__: 'Something else' };
    expect(unplacedErrors(refused, draft)).toEqual(['Enter a whole number.', 'Something else']);
    expect(unplacedErrors({ due_date: 'Invalid date' }, { ...draft, paid: true })).toEqual(['Invalid date']);
  });
});

describe('what confirming a draft no longer asks for', () => {
  const draft = (fields: Parameters<typeof expenseDetail>[0]) => draftOf(expenseDetail(fields), 'es', MONEY);
  const EMPTY = { supplier_tax_id: '', number: '', vat_breakdown: [], total: 0 } as const;

  it('of a receipt, the tax ID, the number and the VAT lines it lacks; of an invoice, its total', () => {
    expect(notAsked(draft({ ...EMPTY, vat_breakdown: [], kind: 'receipt' }), MONEY)).toEqual(['supplier_tax_id', 'number', 'vat_breakdown']);
    expect(notAsked(draft({ ...EMPTY, vat_breakdown: [], kind: 'invoice' }), MONEY)).toEqual(['total']);
  });

  it('a receipt with a VAT line has its total in it; what is written was not missing', () => {
    expect(notAsked(draft({ kind: 'receipt', number: '', total: 0 }), MONEY)).toEqual(['number', 'total']);
    expect(notAsked(draft({ kind: 'receipt' }), MONEY)).toEqual([]);
    expect(notAsked(draft({ kind: 'invoice' }), MONEY)).toEqual([]);
  });

  it('a total that is no amount is still wrong', () => {
    expect(notAsked({ ...draft({ kind: 'invoice' }), total: 'a lot' }, MONEY)).toEqual([]);
  });
});
