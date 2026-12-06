import type { ExpenseRow } from '../operations/expense';

/** The VAT of `expense` that counts as input VAT, as the balance counts it: an invoice's, never a receipt's. */
export function inputVat(expense: Pick<ExpenseRow, 'kind' | 'vat'>): number {
  return expense.kind === 'receipt' ? 0 : expense.vat;
}
