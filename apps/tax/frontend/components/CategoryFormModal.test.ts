// TAX-F02 (create a category of the business's own): the «+» of Categories opens this dialog — Key, Name and
// Description, «Add». It closes when the server saved the category (the live list paints it); a
// refusal keeps it open with each message under its field (a malformed key, a 422; a key that
// exists, the 409 `tax.category_exists` under Key) and nothing is lost of what was typed.
// TAX-F20 (correct one): with a category it is «Edit tax category», the Key shown but never changed, and «Save».
import { afterEach, describe, expect, it } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens } from '../../../../frontend/__tests__/operation-forms';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { click, ionValue, mountTax, settle } from '../__tests__/mount-tax';
import type { CategoryOut } from '../operations/categories';
import CategoryFormModal from './CategoryFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; placeholder?: string; fill?: string; errorText?: string; disabled?: boolean };

async function setup(locale: 'en' | 'es' = 'en', category: CategoryOut | null = null) {
  const m = await mountTax(CategoryFormModal, { props: { open: true, category }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const field = (name: string) => m.inDoc(`tax-category-form-${name}`) as Control;
  const add = () => m.inDoc('tax-category-form-submit') as Control;
  async function fill(values: Record<string, string>) {
    for (const [name, value] of Object.entries(values)) await ionValue(field(name), value, 'ionInput');
  }
  return { ...m, field, add, fill };
}

describe('CategoryFormModal (TAX-F02)', () => {
  it('asks for Key, Name and Description in outlined md boxes, under «New tax category», with «Add»', async () => {
    const s = await setup();
    expect(s.inDoc('tax-category-form')?.getAttribute('aria-label')).toBe('New tax category');
    expect(['key', 'name', 'description'].map((n) => [s.field(n).label, s.field(n).placeholder, s.field(n).fill, s.field(n).getAttribute('mode')])).toEqual([
      ['Key', 'restaurant.food', 'outline', 'md'],
      ['Name', 'general VAT', 'outline', 'md'],
      ['Description', 'optional', 'outline', 'md'],
    ]);
    expect(s.add().textContent?.trim()).toBe('Add');
  });

  it('«Add» waits for a key and a name', async () => {
    const s = await setup();
    expect(await markedOnPress(s.add())).toEqual(['key', 'name']);
    await s.fill({ key: 'product.books' });
    expect(await markedOnPress(s.add())).toEqual(['name']);
    await s.fill({ name: 'Books' });
    expect(s.add().disabled).toBe(false);
  });

  it('sends tax.category.create with what was typed, then closes and starts blank again', async () => {
    const s = await setup();
    s.answer(201, { id: 'c9', key: 'product.books', name: 'Books' });
    await s.fill({ key: ' product.books ', name: 'Books', description: 'Printed books' });
    await click(s.add());
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/tax/categories', query: {}, body: { key: 'product.books', name: 'Books', description: 'Printed books' } },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    // Ionic paints the window while it leaves: it closes with what was typed, never emptied (hub#4973).
    const leave = leaveOf('tax-category-form');
    expect(leave?.leaving.fields).toContain('tax-category-form-name Name=Books');
    expect(leave?.leaving).toEqual(leave?.pressed);
    await s.wrapper.setProps({ open: true });
    await settle();
    expect([s.field('key').value, s.field('name').value, s.field('description').value]).toEqual(['', '', '']);
  });

  it('a malformed key (422) is said under Key, the dialog stays open with what was typed', async () => {
    const s = await setup();
    s.answer(422, { error: { code: 'invalid_payload', message: 'Some fields are not valid.', fields: { key: 'String should match pattern' } } });
    await s.fill({ key: 'Bad Key', name: 'Books' });
    await click(s.add());
    expect(s.field('key').errorText).toBe('String should match pattern');
    expect(s.field('key').classList.contains('ion-invalid')).toBe(true);
    expect(s.field('name').classList.contains('ion-invalid')).toBe(false);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    expect(s.field('key').value).toBe('Bad Key');
  });

  it('a key that exists (409) is said once, under Key, with the server’s words', async () => {
    const s = await setup();
    const message = 'There is already a tax category with that key.';
    s.answer(409, { error: { code: 'tax.category_exists', message, fields: { key: message } } });
    await s.fill({ key: 'restaurant.food', name: 'Food' });
    await click(s.add());
    expect(s.field('key').errorText).toBe(message);
    expect(s.inDoc('tax-category-form-error')).toBeNull();
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.inDoc('tax-category-form')?.getAttribute('aria-label')).toBe('Nueva categoría fiscal');
    expect(['key', 'name', 'description'].map((n) => s.field(n).label)).toEqual(['Clave', 'Nombre', 'Descripción']);
    expect(s.field('name').placeholder).toBe('IVA general');
    expect(s.add().textContent?.trim()).toBe('Añadir');
  });
});

describe('CategoryFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('tax-category-form'),
      change: () => ionValue(s.field('name'), 'Books', 'ionInput'),
      restore: () => ionValue(s.field('name'), '', 'ionInput'),
    });
  });
});

describe('CategoryFormModal: fields refused with the same words (hub#888)', () => {
  // Key, Name and Description each paint a refusal under their own key.
  itTellsTheCorrectedFieldApart(['key', 'name', 'description'], async (locale, refusal) => {
    const s = await setup(locale);
    await s.fill({ key: 'product.books', name: 'Books', description: 'Paper books' });
    s.answer(422, refusal);
    return { field: s.field, send: () => click(s.add()), settle };
  });
});

const BOOKS: CategoryOut = {
  id: 'c7',
  key: 'product.books',
  name: 'Libors',
  description: 'Paper',
  display_name: 'Libors',
  display_description: 'Paper',
  is_system: false,
  is_active: true,
};

describe('CategoryFormModal with a category (TAX-F20)', () => {
  it('is «Edit tax category» with its texts, the Key shown and locked, and «Save»', async () => {
    const s = await setup('en', BOOKS);
    expect(s.inDoc('tax-category-form')?.getAttribute('aria-label')).toBe('Edit tax category');
    expect(['key', 'name', 'description'].map((n) => s.field(n).value)).toEqual(['product.books', 'Libors', 'Paper']);
    expect([s.field('key').disabled, s.field('name').disabled]).toEqual([true, false]);
    expect(s.add().textContent?.trim()).toBe('Save');
    expect(s.add().disabled).toBe(false);
  });

  it('sends tax.category.rename with the key and the corrected texts, then closes', async () => {
    const s = await setup('en', BOOKS);
    s.answer(200, { ...BOOKS, name: 'Books' });
    await s.fill({ name: ' Books ', description: '' });
    await click(s.add());
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/tax/categories/rename', query: {}, body: { tax_category_key: 'product.books', name: 'Books', description: '' } },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a refusal stays in the dialog with the server’s words', async () => {
    const s = await setup('en', BOOKS);
    const message = 'A factory tax category cannot be changed.';
    s.answer(409, { error: { code: 'tax.category_system', message } });
    await s.fill({ name: 'Books' });
    await click(s.add());
    expect(s.inDoc('tax-category-form-error')?.textContent).toContain(message);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('speaks Spanish', async () => {
    const s = await setup('es', BOOKS);
    expect(s.inDoc('tax-category-form')?.getAttribute('aria-label')).toBe('Editar categoría fiscal');
    expect(s.add().textContent?.trim()).toBe('Guardar');
  });
});

describe('CategoryFormModal: its fields are the ones the server describes', () => {
  afterEach(() => formsOfTheScreens());

  const shown = (s: Awaited<ReturnType<typeof setup>>) =>
    s.wrapper.findAll('ion-input, ion-textarea').map((input) => input.attributes('data-testid'));

  it('paints a field the server adds in its place, asks for it when required and sends it', async () => {
    formsOfTheScreens({
      'tax.category.create': (form) => ({
        ...form,
        fields: [...form.fields.slice(0, 2), { ...form.fields[1], name: 'shelf', label: 'Shelf', max_length: 20 }, form.fields[2]],
      }),
    });
    const s = await setup();
    expect(shown(s)).toEqual(['tax-category-form-key', 'tax-category-form-name', 'tax-category-form-shelf', 'tax-category-form-description']);
    expect([s.field('shelf').label, (s.field('shelf') as Control & { maxlength?: number }).maxlength]).toEqual(['Shelf', 20]);
    await s.fill({ key: 'product.books', name: 'Books' });
    expect(await markedOnPress(s.add())).toEqual(['shelf']);

    s.answer(201, { id: 'c9', key: 'product.books', name: 'Books' });
    await s.fill({ shelf: ' Top ' });
    await click(s.add());
    expect(s.sent().map(({ body }) => body)).toEqual([{ key: 'product.books', name: 'Books', shelf: 'Top', description: '' }]);
  });

  it('keeps to the length the server takes', async () => {
    formsOfTheScreens({ 'tax.category.create': (form) => ({ ...form, fields: form.fields.map((field) => ({ ...field, max_length: 12 })) }) });
    const s = await setup();
    expect(['key', 'name', 'description'].map((name) => (s.field(name) as Control & { maxlength?: number }).maxlength)).toEqual([12, 12, 12]);
  });
});
