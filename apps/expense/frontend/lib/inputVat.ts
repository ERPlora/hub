import type { ExpenseRowOut } from '../../../../frontend/generated/operation-types/expense';

/** The VAT of `expense` that counts as input VAT, as the balance counts it: an invoice's, never a receipt's. */
export function inputVat(expense: Pick<ExpenseRowOut, 'kind' | 'vat'>): number {
  return expense.kind === 'receipt' ? 0 : expense.vat;
}
