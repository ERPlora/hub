// The business's own fields in the product form (INVENTORY-F01, F02): the shared block after the product's own fields,
// sent with it when it is created or edited; a refusal goes under its field.
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { type ApiCall, ok, product, refusal } from '../__tests__/mount-inventory';
import { CATEGORIES, searches, setup } from '../__tests__/product-form';

afterEach(() => {
  document.body.innerHTML = '';
});

const field = (id: string, field_type: CustomFieldValueOut['field_type'], value = ''): CustomFieldValueOut => ({
  field_id: id, name: id, field_type, options: [], is_required: false, sort_order: 0, value,
});
const FIELDS = [field('origin', 'text', 'Lugo'), field('weight', 'number', '1.5')];
const EMPTY = FIELDS.map((f) => ({ ...f, value: '' }));
const block = 'inventory-product-custom-fields';

describe('ProductFormModal: the custom fields of the business', () => {
  it('says nothing of them, nor sends any, in a business without fields', async () => {
    const s = await setup();
    expect(s.el(block)).toBeNull();
    await s.fillRequired();
    await s.submit();
    expect(s.sent('/api/inventory/products')).not.toHaveProperty('field_values');
  });

  it('a new product is created with what was typed in them', async () => {
    const s = await setup({ customFields: EMPTY }, { locale: 'es' });
    expect(s.el(block)?.querySelector('h3')?.textContent).toBe('Campos personalizados');
    await s.fillRequired();
    await s.type('inventory-product-field_values.origin', 'Lugo');
    await s.submit();
    expect(s.sent('/api/inventory/products').field_values).toEqual([{ field_id: 'origin', value: 'Lugo' }]);
  });

  it('an edit opens with its values and sends only the one changed', async () => {
    const s = await setup({ product: product(), customFields: FIELDS }, { locale: 'es' });
    expect([s.el('inventory-product-field_values.origin')?.value, s.el('inventory-product-field_values.weight')?.value]).toEqual(['Lugo', '1,5']);
    await s.type('inventory-product-field_values.weight', '2,75');
    await s.submit();
    expect(s.sent('/api/inventory/products/update')).toEqual({ id: product().id, field_values: [{ field_id: 'weight', value: '2.75' }] });
  });

  it('a number that cannot be read is said under its field and nothing is sent', async () => {
    const s = await setup({ product: product(), customFields: FIELDS }, { locale: 'es' });
    await s.type('inventory-product-field_values.weight', 'tres');
    await s.submit();
    expect(s.el('inventory-product-field_values.weight')?.errorText).toBe('Introduce un número.');
    expect(s.calls('/api/inventory/products/update')).toEqual([]);
  });

  it('a refusal of the server is said under its field and the dialog stays', async () => {
    const message = 'This field is required.';
    const s = await setup({ customFields: EMPTY }, {
      api: (call) => (call.url.startsWith('/api/inventory/products') ? refusal(422, 'base.record_field_required', message, { 'field_values.origin': message }) : searches(CATEGORIES)(call)),
    });
    await s.fillRequired();
    await s.submit();
    expect(s.el('inventory-product-field_values.origin')?.errorText).toBe(message);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('something typed in them is a change the way out asks about', async () => {
    const s = await setup({ product: product(), customFields: FIELDS });
    await s.type('inventory-product-field_values.origin', 'Vigo');
    s.el('inventory-product-form-cancel')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('once saved with its photo refused, it goes on from the values it saved', async () => {
    const saved = product({ custom_fields: [{ ...FIELDS[0], value: 'Vigo' }] });
    const api = (call: ApiCall) => {
      if (call.url.includes('/image/upload')) return refusal(503, 'base.photo_not_saved', 'Try again.');
      return call.url.startsWith('/api/inventory/products/update') ? ok(saved) : searches(CATEGORIES)(call);
    };
    const s = await setup({ product: product(), customFields: FIELDS }, { api });
    await s.type('inventory-product-field_values.origin', 'Vigo');
    const input = s.el('inventory-product-image-file') as unknown as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['ABC'], 'mine.png', { type: 'image/png' })] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(s.el('inventory-product-image-preview')?.querySelector('img')?.getAttribute('src')).toMatch(/^data:/));
    await s.submit();
    await vi.waitFor(() => expect(s.el('inventory-product-photo-failed')).not.toBeNull());
    expect(s.el('inventory-product-field_values.origin')?.value).toBe('Vigo');
    await s.submit();
    expect(s.sent('/api/inventory/products/update').field_values).toEqual([]);
  });
});
