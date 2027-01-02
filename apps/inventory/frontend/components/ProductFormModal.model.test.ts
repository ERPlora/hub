// The product form keeps a layout of its own (the photo, the business's money, the fields that follow the type and the
// unit) and reads what the server judges each datum by from the model of the operation it sends (`base.operation.form`):
// the longest text of each field, what «Save» marks as missing, the types of product and what a new one starts with.
// Each test changes the server's model and sees the form follow it.
import type { OperationFormField, OperationFormModel } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens } from '../../../../frontend/__tests__/operation-forms';
import { configureOperationForms } from '../../../../packages/ui/src/components/OperationForm/config';
import told from '../__tests__/forms.json';
import { flush, product } from '../__tests__/mount-inventory';
import { setup } from '../__tests__/product-form';

afterEach(() => {
  formsOfTheScreens();
  document.body.innerHTML = '';
});

type Said = HTMLElement & { maxlength?: number; checked?: boolean; value?: unknown };

const changed =
  (change: (field: OperationFormField) => Partial<OperationFormField>) =>
  (form: OperationFormModel): OperationFormModel => ({ ...form, fields: form.fields.map((field) => ({ ...field, ...change(field) })) });
const longer = (by: number) => changed((field) => (field.max_length === null ? {} : { max_length: field.max_length + by }));
const limits = (s: Awaited<ReturnType<typeof setup>>, ids: string[]) => ids.map((id) => (s.el(`inventory-product-${id}`) as Said | null)?.maxlength);

describe('ProductFormModal: what it asks comes from the model of its operation', () => {
  it('limits each text of a new product as the model of the new product says', async () => {
    formsOfTheScreens({ 'inventory.product.create': longer(1) });
    const s = await setup();
    expect(limits(s, ['name', 'sku', 'ean13', 'description'])).toEqual([201, 65, 14, 2001]);
  });

  it('an edit limits them as the model of the edit says; the SKU, which only a new product takes, as the new one', async () => {
    formsOfTheScreens({ 'inventory.product.update': longer(2) });
    const s = await setup({ product: product() });
    expect(limits(s, ['name', 'sku', 'ean13', 'description'])).toEqual([202, 64, 15, 2002]);
  });

  it('marks what the model of a new product requires; the price goes as 0 when left empty', async () => {
    formsOfTheScreens({ 'inventory.product.create': changed((field) => (field.name === 'ean13' ? { required: true } : {})) });
    const s = await setup();
    expect(await markedOnPress(s.el('inventory-product-form-submit'))).toEqual(['name', 'ean13', 'tax_category_key']);
  });

  it('offers the types of product the model names, in its order', async () => {
    const named: Record<string, string> = { physical: 'Goods', service: 'Work' };
    formsOfTheScreens({
      'inventory.product.create': changed((field) =>
        field.name === 'product_type' ? { options: field.options.map((option) => ({ ...option, label: named[option.value] })) } : {},
      ),
    });
    const s = await setup();
    const options = [...s.el('inventory-product-type')!.querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['Goods', 'Work']);
  });

  it('starts a new product with what the model starts it with: its type, its unit and whether the website shows it', async () => {
    const defaults: Record<string, string | boolean> = { product_type: 'service', unit: 'kg', show_on_website: false };
    formsOfTheScreens({ 'inventory.product.create': changed((field) => (field.name in defaults ? { default: defaults[field.name] } : {})) });
    const s = await setup();
    expect([s.el('inventory-product-type')?.value, s.el('inventory-product-unit')?.value]).toEqual(['service', 'kg']);
    expect((s.el('inventory-product-show-on-website') as Said).checked).toBe(false);
  });

  it('a yes or no is a switch: whether it tracks its stock and whether the website shows it', async () => {
    const s = await setup();
    expect([s.el('inventory-product-track-stock')?.tagName, s.el('inventory-product-show-on-website')?.tagName]).toEqual(['ION-TOGGLE', 'ION-TOGGLE']);
  });
});

describe('ProductFormModal: opened before the model of a new product arrives', () => {
  /** The model of a new product comes only once `arrive` is called, and starts a product in kg. */
  function late(): () => void {
    let arrive = (): void => undefined;
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    const forms = told as unknown as Record<string, Record<string, OperationFormModel>>;
    configureOperationForms({
      load: async (_client, operation, language) => {
        const form = structuredClone(forms[language][operation]);
        if (operation !== 'inventory.product.create') return form;
        await arrived;
        return changed((field) => (field.name === 'unit' ? { default: 'kg' } : {}))(form);
      },
    });
    return arrive;
  }

  it('starts as that model starts a new one once it comes', async () => {
    const arrive = late();
    const s = await setup();
    arrive();
    await flush();
    expect(s.el('inventory-product-unit')?.value).toBe('kg');
  });

  it('keeps what was typed meanwhile', async () => {
    const arrive = late();
    const s = await setup();
    await s.type('inventory-product-name', 'Coffee');
    arrive();
    await flush();
    expect(s.el('inventory-product-name')?.value).toBe('Coffee');
  });
});
