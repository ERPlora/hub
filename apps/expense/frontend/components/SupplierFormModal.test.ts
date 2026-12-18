// Expenses › Suppliers (EXPENSE-F11): a supplier's window, where its name and tax ID are changed; a refusal is said
// beside its field and the window stays open with what was typed.
import { FormModal } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { flush, mountExpense } from '../__tests__/mount-expense';
import SupplierFormModal from './SupplierFormModal.vue';

const SUPPLIER = { id: 's1', name: 'Iberdrola', tax_id: 'A95758389', expense_count: 3, created_at: '2026-01-01', updated_at: '2026-01-01' };

async function setup() {
  const s = await mountExpense(SupplierFormModal, { props: { supplier: SUPPLIER, open: true } });
  const modal = () => s.wrapper.getComponent(FormModal);
  return { ...s, modal };
}

describe('SupplierFormModal', () => {
  it('edits the name and the tax ID, says so and closes', async () => {
    const s = await setup();
    expect([s.modal().props('open'), s.modal().props('title')]).toEqual([true, 'Edit supplier']);
    const name = s.wrapper.get('[data-testid="expense-supplier-name"]');
    expect((name.element as HTMLElement & { value: string }).value).toBe('Iberdrola');
    name.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Iberdrola Clientes' } }));
    s.answerBy({ '/api/expense/suppliers/update': [200, { ...SUPPLIER, name: 'Iberdrola Clientes' }] });
    s.modal().vm.$emit('submit');
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({
      path: '/api/expense/suppliers/update', body: { id: 's1', name: 'Iberdrola Clientes', tax_id: 'A95758389' },
    }));
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Supplier saved');
  });

  it('shows the 409 supplier_exists beside the tax ID, keeps the form open and no empty notice on top', async () => {
    const s = await setup();
    s.answerBy({
      '/api/expense/suppliers/update': [409, { error: {
        code: 'expense.supplier_exists', message: 'There is already a supplier with that tax ID.',
        fields: { tax_id: 'There is already a supplier with that tax ID.' },
      } }],
    });
    s.modal().vm.$emit('submit');
    await flush();
    const tax = s.wrapper.get('[data-testid="expense-supplier-tax-id"]');
    expect((tax.element as HTMLElement & { errorText?: string }).errorText).toBe('There is already a supplier with that tax ID.');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    expect(s.modal().props('error')).toMatchObject({
      message: 'There is already a supplier with that tax ID.',
      code: 'expense.supplier_exists',
      status: 409,
      fields: { tax_id: 'There is already a supplier with that tax ID.' },
    });
    const notice = s.wrapper.find('[data-testid="expense-supplier-form-error"]');
    expect(notice.exists() ? notice.text() : 'none').not.toBe('');
  });

  it('marks an empty rejected name and shows its reason under that field', async () => {
    const s = await setup();
    s.answerBy({
      '/api/expense/suppliers/update': [422, { error: { code: 'invalid_payload', message: 'Check the fields', fields: { name: 'Fill in the supplier name.' } } }],
    });
    s.modal().vm.$emit('submit');
    await flush();
    const name = s.wrapper.get('[data-testid="expense-supplier-name"]');
    expect((name.element as HTMLElement & { errorText?: string }).errorText).toBe('Fill in the supplier name.');
    expect(name.classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
    expect(name.attributes('aria-invalid')).toBe('true');
  });
});

describe('SupplierFormModal: closing with a change not saved (BASE-F05)', () => {
  it('as opened closes; a change asks «Discard changes?»; back as opened closes again', async () => {
    const s = await setup();
    const name = () => s.wrapper.get('[data-testid="expense-supplier-name"]').element;
    const type = (value: string): void => {
      name().dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    };
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('expense-supplier-form'),
      change: () => type('Iberdrola Clientes'),
      restore: () => type(SUPPLIER.name),
    });
  });
});
