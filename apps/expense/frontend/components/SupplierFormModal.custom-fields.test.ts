// The business's own fields on a supplier's window (EXPENSE-F11): the shared block under its name and tax ID.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { flush, mountExpense } from '../__tests__/mount-expense';
import SupplierFormModal from './SupplierFormModal.vue';

const SUPPLIER = { id: 's1', name: 'Iberdrola', tax_id: 'A95758389', expense_count: 3, created_at: '2026-01-01', updated_at: '2026-01-01' };
const UPDATE = '/api/expense/suppliers/update';
const field = (id: string, field_type: CustomFieldValueOut['field_type'], value: string): CustomFieldValueOut => ({
  field_id: id, name: id, field_type, options: [], is_required: false, sort_order: 0, value,
});
const FIELDS = [field('contact', 'text', 'Ana'), field('discount', 'number', '5')];

async function setup(customFields: CustomFieldValueOut[]) {
  const s = await mountExpense(SupplierFormModal, { props: { supplier: SUPPLIER, open: true, customFields } });
  const control = (id: string) => s.wrapper.get(`[data-testid="expense-supplier-field-${id}"]`).element as HTMLElement & { value?: string; errorText?: string };
  async function type(id: string, value: string) {
    control(id).value = value;
    control(id).dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  async function submit() {
    s.wrapper.getComponent(FormModal).vm.$emit('submit');
    await flush();
  }
  return { ...s, control, type, submit };
}

describe('SupplierFormModal: the custom fields of the business', () => {
  it('shows none, nor sends any, where there are none', async () => {
    const s = await setup([]);
    expect(s.wrapper.find('[data-testid="expense-supplier-custom-fields"]').exists()).toBe(false);
    s.answerBy({ [UPDATE]: [200, SUPPLIER] });
    await s.submit();
    expect(s.sent().at(-1)?.body).toEqual({ id: 's1', name: 'Iberdrola', tax_id: 'A95758389' });
  });

  it('opens with its values and saves the one changed', async () => {
    const s = await setup(FIELDS);
    expect([s.control('contact').value, s.control('discount').value]).toEqual(['Ana', '5']);
    await s.type('contact', 'Bea');
    s.answerBy({ [UPDATE]: [200, SUPPLIER] });
    await s.submit();
    expect(s.sent().at(-1)?.body).toMatchObject({ id: 's1', field_values: [{ field_id: 'contact', value: 'Bea' }] });
  });

  it('a number that cannot be read is not sent, and a refusal is said under its field', async () => {
    const s = await setup(FIELDS);
    await s.type('discount', 'mucho');
    await s.submit();
    expect(s.sent().filter((call) => call.path === UPDATE)).toEqual([]);
    expect(s.control('discount').errorText).toBe('Enter a number.');
    await s.type('discount', '6');
    const message = 'This field is required.';
    s.answerBy({ [UPDATE]: [422, { error: { code: 'base.record_field_required', message, fields: { 'field_values.contact': message } } }] });
    await s.submit();
    expect(s.control('contact').errorText).toBe(message);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('something typed in them is asked about before leaving', async () => {
    const s = await setup(FIELDS);
    const mayClose = s.wrapper.getComponent(FormModal).props('canDismiss') as () => Promise<boolean>;
    expect(await mayClose()).toBe(true);
    await s.type('contact', 'Bea');
    void mayClose();
    await flush();
    expect(document.body.textContent).toContain('Discard changes?');
  });
});
