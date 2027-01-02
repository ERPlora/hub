// «CSV tax categories» (WORKBOOK INVENTORY-F09, step 2): one block per fiscal text Taxes did not
// recognise (or «Rows with no tax category»), each with «Pick» (a tax category of Taxes), «Create»
// (Key and Name) or «Skip», and «Confirm & import»; «Cancel» imports nothing.
import type { OperationFormModel } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens } from '../../../../frontend/__tests__/operation-forms';
import { flush, mountInventory, TAX_CATEGORIES } from '../__tests__/mount-inventory';
import type { UnresolvedText } from '../composables/useProductImport';
import ImportTaxModal from './ImportTaxModal.vue';

afterEach(() => {
  formsOfTheScreens();
  document.body.innerHTML = '';
});

type Control = HTMLElement & { value?: unknown; label?: string; placeholder?: string; maxlength?: number };

const choice = (mode: 'pick' | 'create' | 'skip', text: string) => ({ mode, key: '', newKey: '', newName: text });

async function setup(unresolved: unknown[], locale: 'en' | 'es' = 'en') {
  const m = await mountInventory(ImportTaxModal, { props: { open: true, unresolved }, locale, attach: true });
  // Only «Pick» follows the tax categories: without it there is no stream to open.
  if (m.client.stream.subscriptions('tax.category.list').length > 0) {
    const call = await m.live();
    await m.result(call, 'tax.category.list', TAX_CATEGORIES);
  }
  await flush();
  const el = (id: string) => document.querySelector<Control>(`[data-testid="${id}"]`);
  const all = (id: string) => [...document.querySelectorAll<Control>(`[data-testid="${id}"]`)];
  return { ...m, el, all };
}

describe('ImportTaxModal', () => {
  it('one block per text, the rows without one named as such, «Pick» first', async () => {
    const s = await setup([
      { text: 'Vino', choice: choice('pick', 'Vino') },
      { text: '', choice: choice('pick', '') },
    ]);
    expect(s.el('inventory-import-tax')?.getAttribute('aria-label')).toBe('CSV tax categories');
    expect(s.all('inventory-import-tax-text').map((el) => el.textContent?.trim())).toEqual(['“Vino”', 'Rows with no tax category']);
    expect(s.all('inventory-import-tax-mode').map((el) => el.value)).toEqual(['pick', 'pick']);
    expect(s.all('inventory-import-tax-pick')).toHaveLength(2);
    expect(s.el('inventory-import-tax-submit')?.textContent?.trim()).toBe('Confirm & import');
  });

  it('switching to «Create» asks for Key and Name; every change goes to the importer', async () => {
    const s = await setup([{ text: 'Vino', choice: choice('create', 'Vino') }]);
    expect([s.el('inventory-import-tax-new-key')?.label, s.el('inventory-import-tax-new-name')?.label, s.el('inventory-import-tax-new-name')?.value]).toEqual([
      'Key',
      'Name',
      'Vino',
    ]);
    const key = s.el('inventory-import-tax-new-key')!;
    key.value = 'drinks.wine';
    key.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'drinks.wine' } }));
    await flush();
    const mode = s.el('inventory-import-tax-mode')!;
    mode.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'skip' } }));
    await flush();
    expect(s.wrapper.emitted('setChoice')).toEqual([
      ['Vino', { newKey: 'drinks.wine' }],
      ['Vino', { mode: 'skip' }],
    ]);
  });

  it('«Confirm & import» marks what an incomplete block lacks («Pick» without a category, «Create» without a key), and is off while the import runs', async () => {
    const marked = async (row: UnresolvedText) => {
      const s = await setup([row]);
      return markedOnPress(s.el('inventory-import-tax-submit'));
    };
    expect(await marked({ text: 'Vino', choice: choice('pick', 'Vino') })).toEqual(['key.0']);
    document.body.innerHTML = '';
    expect(await marked({ text: 'Vino', choice: { ...choice('pick', 'Vino'), key: 'product.generic' } })).toEqual([]);
    document.body.innerHTML = '';
    expect(await marked({ text: 'Vino', choice: choice('create', 'Vino') })).toEqual(['new_key.0']);
    document.body.innerHTML = '';
    expect(await marked({ text: 'Vino', choice: { ...choice('create', 'Vino'), newKey: 'drinks.wine' } })).toEqual([]);
    document.body.innerHTML = '';
    expect(await marked({ text: 'Vino', choice: choice('skip', 'Vino') })).toEqual([]);
    document.body.innerHTML = '';
    const running = await mountInventory(ImportTaxModal, {
      props: { open: true, pending: true, unresolved: [{ text: 'Vino', choice: choice('skip', 'Vino') }] },
      attach: true,
    });
    await flush();
    expect((running.wrapper.find('[data-testid="inventory-import-tax-submit"]').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });

  it('«Confirm & import» and «Cancel» go to the importer', async () => {
    const s = await setup([{ text: 'Vino', choice: choice('skip', 'Vino') }]);
    s.el('inventory-import-tax-submit')!.click();
    await flush();
    expect(s.wrapper.emitted('confirm')).toHaveLength(1);
    s.el('inventory-import-tax-cancel')!.click();
    await flush();
    expect(s.wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('speaks Spanish', async () => {
    const s = await setup([{ text: '', choice: choice('pick', '') }], 'es');
    expect(s.el('inventory-import-tax')?.getAttribute('aria-label')).toBe('Categorías fiscales del CSV');
    expect(s.el('inventory-import-tax-text')?.textContent?.trim()).toBe('Filas sin categoría fiscal');
  });
});


describe('ImportTaxModal: Android Back with unsaved changes (hub#1046, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const unresolved = [{ text: 'Vino', choice: choice('create', 'Vino') }];
    const s = await setup(unresolved);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('inventory-import-tax'),
      change: async () => {
        await s.wrapper.setProps({ unresolved: [{ text: 'Vino', choice: { ...choice('create', 'Vino'), newKey: 'drinks.wine' } }] });
        await flush();
      },
      restore: async () => {
        await s.wrapper.setProps({ unresolved });
        await flush();
      },
    });
  });
});

// «Create» makes a tax category of Taxes: its key and name are asked as the model of that operation says.
describe('ImportTaxModal: a new tax category is asked as Taxes\' model of one says', () => {
  const changed = (form: OperationFormModel): OperationFormModel => ({
    ...form,
    fields: form.fields.map((field) => ({
      ...field,
      label: `${field.label}!`,
      max_length: (field.max_length ?? 0) + 1,
      placeholder: field.name === 'key' ? 'shop.books' : field.placeholder,
      required: false,
    })),
  });

  const said = async () => {
    const s = await setup([{ text: 'Vino', choice: choice('create', 'Vino') }]);
    return ['inventory-import-tax-new-key', 'inventory-import-tax-new-name'].map((id) => [s.el(id)?.label, s.el(id)?.placeholder, s.el(id)?.maxlength]);
  };

  it('names, limits and exemplifies the key and limits the name as Taxes says', async () => {
    expect(await said()).toEqual([
      ['Key', 'restaurant.food', 80],
      ['Name', undefined, 255],
    ]);
  });

  it('follows that model when it says otherwise', async () => {
    formsOfTheScreens({ 'tax.category.create': changed });
    expect(await said()).toEqual([
      ['Key!', 'shop.books', 81],
      ['Name!', undefined, 256],
    ]);
  });

  it('a key the model does not require is not marked', async () => {
    formsOfTheScreens({ 'tax.category.create': changed });
    const s = await setup([{ text: 'Vino', choice: choice('create', 'Vino') }]);
    expect(await markedOnPress(s.el('inventory-import-tax-submit'))).toEqual([]);
  });
});
