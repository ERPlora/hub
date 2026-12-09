// The reasons under the fields of an expense that could not be confirmed or saved: each goes as soon as the person
// fills that field, or when the expense no longer asks for it (EXPENSE-F06, EXPENSE-F08; hub#3322).
import { describe, expect, it } from 'vitest';

import { expenseDetail, expensePage } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

const TO_FILL = 'Fill this in to confirm the expense.';
const ADD_LINE = 'Add at least one VAT line. If the invoice has no VAT, use 0%.';
const NOT_WHOLE = 'Enter a whole number.';
const EMPTY = { supplier_name: '', supplier_tax_id: '', number: '', issue_date: null, vat_breakdown: [], total: 0 };
const INVOICE_LACKS = { supplier_name: TO_FILL, issue_date: TO_FILL, supplier_tax_id: TO_FILL, number: TO_FILL, vat_breakdown: ADD_LINE };

async function refused(detail: ReturnType<typeof expenseDetail>, path: 'confirm' | 'update', fields: Record<string, string>) {
  const m = await mountExpense(ExpenseDetailPage, { path: `/expense/expenses/${detail.id}`, props: { id: detail.id }, stubs: { ExpenseDocument: true } });
  await m.live();
  await m.result('expense.expense.get', detail, { id: detail.id });
  await m.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review', limit: 100, offset: 0 });
  m.answerBy({
    '/api/expense/expenses/update': [200, detail],
    [`/api/expense/expenses/${path}`]: [422, { error: { code: 'invalid_payload', message: 'Some data are missing.', fields } }],
  });
  const at = (id: string) => m.wrapper.get(`[data-testid="expense-${id}"]`);
  if (detail.status === 'confirmed') await at('edit').trigger('click');
  await at(path === 'confirm' ? 'confirm' : 'save').trigger('click');
  await flush();
  return {
    /** Types in the field the way Ionic says it: the native keystroke and its own event. */
    async type(id: string, value: string): Promise<void> {
      const el = at(id).element;
      el.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await flush();
    },
    async choose(id: string, value: string): Promise<void> {
      at(id).element.dispatchEvent(new CustomEvent('ionChange', { bubbles: true, detail: { value } }));
      await flush();
    },
    async press(id: string): Promise<void> {
      await at(id).trigger('click');
      await flush();
    },
    said: () => m.wrapper.getComponent({ name: 'ExpenseForm' }).props('errors') as Record<string, string>,
  };
}

describe('ExpenseDetailPage: the reason of a field goes once it is corrected', () => {
  it('a receipt asks for no tax ID, number nor VAT line: switching to it takes their reasons away, and leaves the rest', async () => {
    const s = await refused(expenseDetail(EMPTY), 'confirm', INVOICE_LACKS);
    expect(s.said()).toEqual(INVOICE_LACKS);
    await s.type('form-supplier', 'Mercería Lola');
    expect(Object.keys(s.said())).not.toContain('supplier_name');
    await s.choose('form-kind', 'receipt');
    expect(s.said()).toEqual({ issue_date: TO_FILL });
  });

  it('back to an invoice, only the total stops being asked for: the next try says the rest', async () => {
    const s = await refused(expenseDetail({ ...EMPTY, kind: 'receipt' }), 'confirm', { supplier_name: TO_FILL, total: TO_FILL });
    await s.choose('form-kind', 'invoice');
    expect(s.said()).toEqual({ supplier_name: TO_FILL });
  });

  it('a receipt whose total was missing has one as soon as it has a VAT line', async () => {
    const s = await refused(expenseDetail({ ...EMPTY, kind: 'receipt' }), 'confirm', { total: TO_FILL });
    await s.press('vat-add');
    expect(s.said()).toEqual({});
  });

  it('a wrong tax ID is still wrong in a receipt', async () => {
    const detail = expenseDetail({ status: 'confirmed', supplier_tax_id: 'A'.repeat(40) });
    const s = await refused(detail, 'update', { supplier_tax_id: 'Too long.', number: 'Too long.' });
    await s.choose('form-kind', 'receipt');
    expect(s.said()).toEqual({ supplier_tax_id: 'Too long.', number: 'Too long.' });
  });

  it('adding the VAT line it asked for takes its reason away', async () => {
    const s = await refused(expenseDetail(EMPTY), 'confirm', INVOICE_LACKS);
    await s.press('vat-add');
    expect(Object.keys(s.said())).toEqual(['supplier_name', 'issue_date', 'supplier_tax_id', 'number']);
  });

  it('removing a VAT line takes away the reasons of the lines: the one below takes its place', async () => {
    const line = { base: 10000, rate: '21.00', tax: 2100 };
    const s = await refused(expenseDetail({ vat_breakdown: [line, line] }), 'update', { 'vat_breakdown.0.base': NOT_WHOLE, category: 'Pick one.' });
    await s.press('vat-remove-0');
    expect(s.said()).toEqual({ category: 'Pick one.' });
  });

  it('two amounts refused with the same words are told apart by their name', async () => {
    const fields = { withholding_amount: NOT_WHOLE, total: NOT_WHOLE, 'vat_breakdown.0.base': NOT_WHOLE, 'vat_breakdown.0.rate': NOT_WHOLE, 'vat_breakdown.0.tax': NOT_WHOLE };
    const s = await refused(expenseDetail(), 'update', fields);
    for (const [id, field] of [['form-total', 'total'], ['vat-base-0', 'vat_breakdown.0.base'], ['vat-rate-0', 'vat_breakdown.0.rate'], ['vat-tax-0', 'vat_breakdown.0.tax'], ['form-withholding-amount', 'withholding_amount']]) {
      expect(Object.keys(s.said()), field).toContain(field);
      await s.type(id, '10');
      expect(Object.keys(s.said()), field).not.toContain(field);
    }
    expect(s.said()).toEqual({});
  });

  it('what was refused of the kind or of the payment goes when that choice changes, not with the other', async () => {
    const s = await refused(expenseDetail(), 'update', { kind: 'Pick a kind.', paid: 'Say whether it is paid.' });
    await s.choose('form-kind', 'receipt');
    expect(s.said()).toEqual({ paid: 'Say whether it is paid.' });
    await s.choose('form-paid', 'true');
    expect(s.said()).toEqual({});
  });
});
