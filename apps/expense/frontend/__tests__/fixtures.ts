import type { BalanceOut, ExpenseOut, ExpenseRowOut, Page_ExpenseRowOut_, PayableOut } from '../../../../frontend/generated/operation-types/expense';

export function expenseRow(fields: Partial<ExpenseRowOut> = {}): ExpenseRowOut {
  return {
    id: 'e1',
    title: fields.supplier_name ?? 'Iberdrola',
    status: 'to_review',
    kind: 'invoice',
    supplier_name: 'Iberdrola',
    supplier_tax_id: 'A95758389',
    number: 'F-2026-12',
    issue_date: '2026-12-03',
    base: 10000,
    vat: 2100,
    total: 12100,
    category: 'supplies',
    paid: false,
    due_date: '2026-12-20',
    registry_year: null,
    registry_number: null,
    registry: '',
    reading_failure: '',
    possible_duplicate: false,
    no_data: false,
    file_name: 'december.pdf',
    created_at: '2026-12-03T10:00:00Z',
    updated_at: '2026-12-03T10:00:00Z',
    ...fields,
  };
}

export function expenseDetail(fields: Partial<ExpenseOut> = {}): ExpenseOut {
  return {
    ...expenseRow(fields),
    supplier: null,
    vat_breakdown: [{ base: 10000, rate: '21.00', tax: 2100 }],
    withholding_rate: null,
    withholding_amount: 0,
    duplicates: [],
    document: { name: 'december.pdf', content_type: 'application/pdf', size: 420 },
    confirmed_at: null,
    bank_charge: null,
    document_currency: '',
    ...fields,
  };
}

export function expensePage(fields: Partial<Page_ExpenseRowOut_> = {}): Page_ExpenseRowOut_ {
  return { rows: [expenseRow()], total: 1, limit: 50, offset: 0, ...fields };
}

export function balance(fields: Partial<BalanceOut> = {}): BalanceOut {
  return {
    period: 'this_month',
    date_from: '2026-12-01',
    date_to: '2026-12-31',
    income: 500000,
    expenses: 100000,
    result: 400000,
    result_is: 'vat_due_taken_off',
    vat_output: 105000,
    vat_input: 21000,
    vat_due: 84000,
    vat_to_offset: 0,
    payable: 24200,
    payable_count: 2,
    expense_count: 3,
    ...fields,
  };
}

/** What is owed today, of any date: not the balance's own figure, so a test sees which one a screen reads. */
export function payable(fields: Partial<PayableOut> = {}): PayableOut {
  return {
    payable: 36300,
    payable_count: 3,
    upcoming: [{ id: 'e9', supplier_name: 'Endesa', number: 'F-9', due_date: '2027-01-10', total: 12100, overdue: false }],
    ...fields,
  };
}

/** A PDF the browser says weighs `size` bytes, without holding them. */
export function fileOfSize(name: string, size: number): File {
  const file = new File(['%PDF-1.4'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}
