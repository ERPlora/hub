import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { mountExpense } from '../__tests__/mount-expense';
import ExpenseReadonly from './ExpenseReadonly.vue';

describe('ExpenseReadonly', () => {
  it('shows every expense value as readable text without form controls', async () => {
    const s = await mountExpense(ExpenseReadonly, {
      props: { expense: expenseDetail({ status: 'confirmed', withholding_rate: '15.00', withholding_amount: 1500, total: 10600 }) },
    });
    await s.live();

    expect(s.wrapper.findAll('ion-input, ion-select, ion-segment, input, select').length).toBe(0);
    for (const label of ['Document type', 'Supplier', 'Supplier tax ID', 'Invoice number', 'Date', 'Category', 'VAT rates', 'Total', 'Payment']) {
      expect(s.wrapper.text()).toContain(label);
    }
    expect(s.wrapper.get('[data-testid="expense-readonly-total"]').text()).toContain('€106.00');
    expect(s.wrapper.get('[data-testid="expense-readonly-withholding"]').text()).toContain('15.00');
    expect(s.wrapper.get('[data-testid="expense-readonly-payment"]').text()).toContain('Pending');
  });

  it('writes the VAT and withholding rates with the sign where the language puts it: «21%» in English, «21 %» in Spanish', async () => {
    const expense = expenseDetail({ status: 'confirmed', withholding_rate: '15.00', withholding_amount: 1500 });
    const english = await mountExpense(ExpenseReadonly, { props: { expense } });
    await english.live();
    expect(english.wrapper.get('[data-testid="expense-readonly-vat"]').text()).toBe('Base €100.00 · 21% · VAT €21.00');
    expect(english.wrapper.get('[data-testid="expense-readonly-withholding"]').text()).toContain('15% · €15.00');

    const spanish = await mountExpense(ExpenseReadonly, { locale: 'es', props: { expense } });
    await spanish.live();
    expect(spanish.wrapper.get('[data-testid="expense-readonly-vat"]').text()).toContain('21 %');
  });

  it('reads the payment as «Pagada» or «Pendiente», never as «Sí»', async () => {
    const paid = await mountExpense(ExpenseReadonly, { locale: 'es', props: { expense: expenseDetail({ status: 'confirmed', paid: true }) } });
    await paid.live();
    expect(paid.wrapper.get('[data-testid="expense-readonly-payment"]').text()).toBe('Pagada');
    const pending = await mountExpense(ExpenseReadonly, { locale: 'es', props: { expense: expenseDetail({ status: 'confirmed', paid: false }) } });
    await pending.live();
    expect(pending.wrapper.get('[data-testid="expense-readonly-payment"]').text()).toBe('Pendiente');
  });

  it('paints every value as loading while the document is being read, never as dashes or zeros', async () => {
    const reading = expenseDetail({ status: 'reading', supplier_name: '', supplier_tax_id: '', number: '', issue_date: null, total: 0, vat_breakdown: [] });
    const s = await mountExpense(ExpenseReadonly, { props: { expense: reading } });
    await s.live();

    const list = s.wrapper.get('[data-testid="expense-readonly"]');
    expect(list.attributes('aria-busy')).toBe('true');
    expect(s.wrapper.text()).toContain('Supplier');
    expect(s.wrapper.findAll('dd').length).toBe(s.wrapper.findAll('dt').length);
    expect(s.wrapper.findAll('dd ion-skeleton-text').length).toBe(s.wrapper.findAll('dt').length);
    expect(s.wrapper.text()).not.toContain('—');
    expect(s.wrapper.text()).not.toContain('€0.00');

    await s.wrapper.setProps({ expense: expenseDetail({ status: 'to_review' }) });
    expect(s.wrapper.find('ion-skeleton-text').exists()).toBe(false);
    expect(list.attributes('aria-busy')).toBeUndefined();
    expect(s.wrapper.get('[data-testid="expense-readonly-total"]').text()).toContain('€121.00');
  });
});

