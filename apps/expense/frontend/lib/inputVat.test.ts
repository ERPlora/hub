import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { inputVat } from './inputVat';

describe('inputVat', () => {
  it('counts the VAT of an invoice', () => {
    expect(inputVat(expenseDetail({ kind: 'invoice', vat: 2100 }))).toBe(2100);
  });

  it('never counts the VAT of a receipt, as the balance does not', () => {
    expect(inputVat(expenseDetail({ kind: 'receipt', vat: 2100 }))).toBe(0);
  });
});
