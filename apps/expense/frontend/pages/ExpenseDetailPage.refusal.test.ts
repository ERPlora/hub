import { describe, expect, it } from 'vitest';

import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';

type Review = Awaited<ReturnType<typeof openReview>>;

const TO_FILL = 'Fill this in to confirm the expense.';
const ADD_VAT = 'Add at least one VAT line. If the invoice has no VAT, use 0%.';
const EMPTY = { supplier_name: '', supplier_tax_id: '', number: '', issue_date: null, total: 0 };

function refused(fields: Record<string, string>): [number, unknown] {
  return [422, { error: { code: 'invalid_payload', message: 'Some data are missing to confirm the expense.', fields } }];
}

/** The field by its test id; a date's is its ion-input, inside the box the form names. */
function field(s: Review, testid: string): HTMLElement & { errorText?: string; value?: string } {
  const found = s.wrapper.get(`[data-testid="${testid}"]`);
  const host = found.element.matches('ion-input, ion-select') ? found : found.get('ion-input');
  return host.element as HTMLElement & { errorText?: string; value?: string };
}

const reasonOf = (s: Review, testid: string): string | undefined => field(s, testid).errorText || undefined;

/** What typing in a field does: its own `ionInput`, and the native `input` that bubbles up the form. */
async function type(s: Review, testid: string, value: string): Promise<void> {
  const el = field(s, testid);
  el.value = value;
  el.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}

async function confirmRefused(s: Review, fields: Record<string, string>, detail = expenseDetail()): Promise<void> {
  s.answerBy({ '/api/expense/expenses/update': [200, detail], '/api/expense/expenses/confirm': refused(fields) });
  await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
  await flush();
}

async function openEmpty(fields: Parameters<typeof expenseDetail>[0] = {}): Promise<Review> {
  const detail = expenseDetail({ ...EMPTY, vat_breakdown: [], ...fields });
  return openReview(detail, [expenseRow({ ...EMPTY, ...fields })]);
}

describe('ExpenseDetailPage: a refused field’s reason goes once corrected', () => {
  it('a reason under a field goes as soon as that field is typed in; the others keep theirs (EXPENSE-F06)', async () => {
    const s = await openEmpty();
    await confirmRefused(s, { supplier_name: TO_FILL, number: TO_FILL, issue_date: TO_FILL, vat_breakdown: ADD_VAT });
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);

    await type(s, 'expense-form-supplier', 'Figma');
    expect(reasonOf(s, 'expense-form-supplier')).toBeUndefined();
    expect(s.wrapper.get('[data-testid="expense-form-supplier"]').classes()).not.toContain('ion-invalid');
    expect(reasonOf(s, 'expense-form-number')).toBe(TO_FILL);
    expect(reasonOf(s, 'expense-form-date')).toBe(TO_FILL);
    expect(s.wrapper.text()).toContain(ADD_VAT);
  });

  it('a date picked takes its reason away (EXPENSE-F04)', async () => {
    const s = await openEmpty();
    await confirmRefused(s, { supplier_name: TO_FILL, issue_date: TO_FILL });
    expect(reasonOf(s, 'expense-form-date')).toBe(TO_FILL);
    // What the calendar does once a day is picked: the field says so as typing would.
    field(s, 'expense-form-date').dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    expect(reasonOf(s, 'expense-form-date')).toBeUndefined();
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('from an invoice to a receipt, the reasons of what a receipt does not ask for go (EXPENSE-F04)', async () => {
    const s = await openEmpty();
    await confirmRefused(s, { supplier_name: TO_FILL, number: TO_FILL, vat_breakdown: ADD_VAT });
    await s.wrapper.get('[data-testid="expense-form-kind"]').trigger('ionChange', { detail: { value: 'receipt' } });
    await flush();
    expect(reasonOf(s, 'expense-form-number')).toBeUndefined();
    expect(s.wrapper.text()).not.toContain(ADD_VAT);
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('from a receipt to an invoice, the total’s reason goes: an invoice works it out from its lines', async () => {
    const s = await openEmpty({ kind: 'receipt' });
    await confirmRefused(s, { supplier_name: TO_FILL, total: TO_FILL });
    expect(reasonOf(s, 'expense-form-total')).toBe(TO_FILL);
    await s.wrapper.get('[data-testid="expense-form-kind"]').trigger('ionChange', { detail: { value: 'invoice' } });
    await flush();
    expect(reasonOf(s, 'expense-form-total')).toBeUndefined();
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('the total typed takes its reason away', async () => {
    const s = await openEmpty({ kind: 'receipt' });
    await confirmRefused(s, { supplier_name: TO_FILL, total: TO_FILL });
    await type(s, 'expense-form-total', '12.10');
    expect(reasonOf(s, 'expense-form-total')).toBeUndefined();
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('adding a VAT line takes away «Add at least one VAT line»', async () => {
    const s = await openEmpty();
    await confirmRefused(s, { supplier_name: TO_FILL, vat_breakdown: ADD_VAT });
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    await flush();
    expect(s.wrapper.text()).not.toContain(ADD_VAT);
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('the VAT and the total the form works out take their own reasons away (EXPENSE-F04)', async () => {
    const s = await openEmpty();
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    await confirmRefused(s, { supplier_name: TO_FILL, 'vat_breakdown.0.base': TO_FILL, 'vat_breakdown.0.tax': TO_FILL, total: TO_FILL }, expenseDetail({ ...EMPTY, vat_breakdown: [] }));
    expect(reasonOf(s, 'expense-vat-tax-0')).toBe(TO_FILL);

    await type(s, 'expense-vat-base-0', '200');
    expect(field(s, 'expense-vat-tax-0').value).toBe('42.00');
    expect(['expense-vat-base-0', 'expense-vat-tax-0', 'expense-form-total'].map((each) => reasonOf(s, each))).toEqual([undefined, undefined, undefined]);
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('a worked-out VAT that empties again keeps its reason: it is still missing', async () => {
    const s = await openEmpty();
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    await type(s, 'expense-vat-base-0', '200');
    await confirmRefused(s, { 'vat_breakdown.0.tax': TO_FILL }, expenseDetail({ ...EMPTY, vat_breakdown: [] }));
    await type(s, 'expense-vat-base-0', '');
    expect(reasonOf(s, 'expense-vat-tax-0')).toBe(TO_FILL);
  });

  it('a field of a VAT line is told apart by its name, even with the same words as another', async () => {
    // Its VAT was typed by hand, so it does not follow the base and the rate.
    const s = await openReview(expenseDetail({ vat_breakdown: [{ base: 10000, rate: '21.00', tax: 2000 }] }));
    const same = 'Enter a whole number.';
    const line = ['expense-vat-base-0', 'expense-vat-rate-0', 'expense-vat-tax-0'];
    for (const typed of line) {
      await confirmRefused(s, { 'vat_breakdown.0.base': same, 'vat_breakdown.0.rate': same, 'vat_breakdown.0.tax': same });
      await type(s, typed, '10');
      expect(line.map((each) => reasonOf(s, each))).toEqual(line.map((each) => each === typed ? undefined : same));
    }
  });

  it('the withholding rate and its amount are told apart by their names too', async () => {
    const s = await openReview();
    const same = 'Enter a whole number.';
    await confirmRefused(s, { withholding_rate: same, withholding_amount: same });
    await type(s, 'expense-form-withholding-rate', '15');
    expect(reasonOf(s, 'expense-form-withholding-rate')).toBeUndefined();
    expect(reasonOf(s, 'expense-form-withholding-amount')).toBe(same);
  });

  it('removing a VAT line takes away its reasons and those of the lines that move up into its place', async () => {
    const two = [{ base: 10000, rate: '21.00', tax: 2100 }, { base: 5000, rate: '10.00', tax: 500 }];
    const s = await openReview(expenseDetail({ vat_breakdown: two }));
    await confirmRefused(s, { 'vat_breakdown.0.base': 'First', 'vat_breakdown.1.base': 'Second' });
    await s.wrapper.get('[data-testid="expense-vat-remove-1"]').trigger('click');
    await flush();
    expect(reasonOf(s, 'expense-vat-base-0')).toBe('First');

    await confirmRefused(s, { 'vat_breakdown.0.base': 'First' });
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    await flush();
    await confirmRefused(s, { 'vat_breakdown.0.base': 'First', 'vat_breakdown.1.base': 'Second' });
    await s.wrapper.get('[data-testid="expense-vat-remove-0"]').trigger('click');
    await flush();
    expect(reasonOf(s, 'expense-vat-base-0')).toBeUndefined();
    // Nor does a line added afterwards in the second place say what the second line was refused for.
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    await flush();
    expect(reasonOf(s, 'expense-vat-base-1')).toBeUndefined();
  });

  it('the same refusal answered again says a corrected reason again: nobody judged it right', async () => {
    const s = await openEmpty();
    await confirmRefused(s, { supplier_name: TO_FILL, number: TO_FILL });
    await type(s, 'expense-form-supplier', 'Figma');
    expect(reasonOf(s, 'expense-form-supplier')).toBeUndefined();
    await confirmRefused(s, { supplier_name: TO_FILL, number: TO_FILL });
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
  });

  it('correcting a confirmed expense: an emptied field’s reason goes once it is typed again (EXPENSE-F08)', async () => {
    const s = await openReview(expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 8 }), []);
    await s.wrapper.get('[data-testid="expense-edit"]').trigger('click');
    await type(s, 'expense-form-supplier', '');
    s.answerBy({ '/api/expense/expenses/update': refused({ supplier_name: TO_FILL }) });
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(reasonOf(s, 'expense-form-supplier')).toBe(TO_FILL);
    await type(s, 'expense-form-supplier', 'Iberdrola');
    expect(reasonOf(s, 'expense-form-supplier')).toBeUndefined();
  });

  it('a save refused after a refused confirmation leaves only its own reasons, and the old ones do not come back', async () => {
    const s = await openEmpty();
    await confirmRefused(s, { supplier_name: TO_FILL, number: TO_FILL });
    await type(s, 'expense-form-supplier', 'Figma');
    s.answerBy({ '/api/expense/expenses/update': refused({ withholding_rate: 'Enter a number.' }) });
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(reasonOf(s, 'expense-form-withholding-rate')).toBe('Enter a number.');
    expect(reasonOf(s, 'expense-form-number')).toBeUndefined();

    await type(s, 'expense-form-withholding-rate', '15');
    s.answerBy({ '/api/expense/expenses/update': [200, expenseDetail({ ...EMPTY, vat_breakdown: [], supplier_name: 'Figma' })] });
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(reasonOf(s, 'expense-form-supplier')).toBeUndefined();
    expect(reasonOf(s, 'expense-form-number')).toBeUndefined();
  });

  // A base below zero went to the server as left empty, and its answer took the place of the field's own reason.
  it('an amount its field refuses is not sent: the field keeps saying why, on «Confirm» and on Enter (EXPENSE-F04)', async () => {
    const s = await openReview();
    const updates = () => s.sent().filter((call) => call.path === '/api/expense/expenses/update');
    await type(s, 'expense-vat-base-0', '-20');
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(updates()).toHaveLength(0);
    expect(reasonOf(s, 'expense-vat-base-0')).toBe('This amount cannot be negative.');
    await type(s, 'expense-vat-base-0', '200');
    await type(s, 'expense-form-withholding-amount', '-5');
    field(s, 'expense-form-withholding-amount').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await flush();
    expect(updates()).toHaveLength(0);
    expect(reasonOf(s, 'expense-form-withholding-amount')).toBe('This amount cannot be negative.');
  });
});
