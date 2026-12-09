import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { draftOf, expectedTotal, inputOf, totalMismatch, unplacedReasons } from './expenseDraft';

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

  it('keeps apart, once each, the reasons of a refusal the form has no field for', () => {
    expect(unplacedReasons({
      supplier_name: 'Required.', vat_breakdown: 'Add a rate.', 'vat_breakdown.1.rate': 'At most 100.', due_date: 'Not a day.',
      'vat_breakdown.0': 'Not a VAT rate.', 'vat_breakdown.2': 'Not a VAT rate.', id: 'Not an expense.', __all__: 'Try again.',
    })).toEqual(['Not a VAT rate.', 'Not an expense.', 'Try again.']);
    expect(unplacedReasons({})).toEqual([]);
  });
});
