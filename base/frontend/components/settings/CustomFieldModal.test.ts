// «New custom field» and «Edit · {name}» (BASE-F145): Name, Type (Text, Number, Date, Yes/No,
// Select, Long text), the Options of a select (comma-separated), Order and Required; editing adds
// «Active». The server's refusals go under their field: a name taken, a select without options, a
// type that cannot change once records have values.
import { toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { approvalDialog, approvalSettled, asksApproval } from '../../__tests__/approval-dialog';
import { itTellsTheCorrectedFieldApart, refusingWindow } from '../../__tests__/same-words-refusal';
import { flush, mountBase } from '../../__tests__/mount-base';
import { json, openWindow, sent } from '../../__tests__/mount-window';
import type { CustomFieldRow } from '../../../../frontend/generated/operation-types/base';
import CustomFieldModal from './CustomFieldModal.vue';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../../__tests__/approval-dialog')).ionicWithApprovalDialog(importOriginal));
beforeEach(() => {
  approvalDialog.reset();
});

const DYE: CustomFieldRow = { id: 'f1', entity: 'customer.customer', name: 'Dye', field_type: 'select', options: ['Blonde', 'Brown'], is_required: true, sort_order: 3, is_active: true };

const ENTITY = 'customer.customer';

/** What the server refuses `field` for. */
const refusal = (code: string, field: string, message: string): Response =>
  Response.json({ error: { code, message, fields: { [field]: message } } }, { status: 422 });

async function setup(field: CustomFieldRow | null = null, locale: 'en' | 'es' = 'en') {
  const w = await openWindow(mountBase, CustomFieldModal, { props: { field, entity: ENTITY }, testid: 'custom-field-form', locale });
  /** As Ionic does: the select takes the value, then says so. */
  async function choose(id: string, value: string) {
    w.el(id).value = value;
    w.el(id).dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  }
  return { ...w, choose };
}

describe('CustomFieldModal', () => {
  it('«New custom field»: name, type (Text first) and order; the options only for a select', async () => {
    const s = await setup();
    expect(document.querySelector('[data-testid="custom-field-form"]')?.getAttribute('aria-label')).toBe('New custom field');
    expect([...s.el('custom-field-form-type').querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim())).toEqual([
      'Text',
      'Number',
      'Date',
      'Yes/No',
      'Select',
      'Long text',
    ]);
    expect(s.el('custom-field-form-options')).toBeNull();
    await s.choose('custom-field-form-type', 'select');
    expect(s.el('custom-field-form-options')).not.toBeNull();
    expect(s.el('custom-field-form-active')).toBeNull();
  });

  it('an order typed with a comma («1,5») is sent as typed, for the server to refuse under it, never as 0', async () => {
    const s = await setup();
    s.net.onApi(() => json(DYE, 201));
    await s.type('custom-field-form-name', 'Dye');
    await s.type('custom-field-form-order', '1,5');
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({ body: { sort_order: '1,5' } });
  });

  it('creates a select with its options and «Required», says «Field created»', async () => {
    const s = await setup();
    s.net.onApi(() => json(DYE, 201));
    await s.type('custom-field-form-name', 'Dye');
    await s.choose('custom-field-form-type', 'select');
    await s.type('custom-field-form-options', 'Blonde, Brown , ,Red');
    s.el('custom-field-form-required').dispatchEvent(new CustomEvent('ionChange', { detail: { checked: true } }));
    await flush();
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({
      path: '/api/custom-fields',
      body: { entity: ENTITY, name: 'Dye', field_type: 'select', options: ['Blonde', 'Brown', 'Red'], is_required: true, sort_order: 0 },
    });
    expect(toastSuccess).toHaveBeenCalledWith('Field created');
  });

  it('«Edit · {name}» starts from the field (options as a list), adds «Active» and updates it', async () => {
    const s = await setup(DYE);
    expect(document.querySelector('[data-testid="custom-field-form"]')?.getAttribute('aria-label')).toBe('Edit · Dye');
    expect(s.el('custom-field-form-options').value).toBe('Blonde, Brown');
    expect([s.el('custom-field-form-required').checked, s.el('custom-field-form-active').checked]).toEqual([true, true]);
    s.net.onApi(() => json(DYE));
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/custom-fields/update', body: { id: 'f1', field_type: 'select', is_active: true } });
    expect(toastSuccess).toHaveBeenCalledWith('Field updated');
  });

  it('the server\'s refusals go under their field', async () => {
    const s = await setup(DYE);
    const HAS_VALUES = 'This field already has values: its type cannot change.';
    s.net.onApi(() => refusal('base.record_field_has_values', 'field_type', HAS_VALUES));
    await s.choose('custom-field-form-type', 'text');
    await s.save();
    expect(s.el('custom-field-form-type').errorText).toBe(HAS_VALUES);
    expect(s.open.value).toBe(true);
  });
});

/** A person types in the field: the native `input` bubbles out of it, then Ionic's `ionInput`. */
async function retype(s: { el: (id: string) => HTMLElement | null; type: (id: string, value: string) => Promise<void> }, id: string, value: string) {
  s.el(id)!.dispatchEvent(new Event('input', { bubbles: true }));
  await s.type(id, value);
}

// BASE-F145, hub#3322: a refused field's reason goes as soon as that field is corrected, told apart by its name.
describe('CustomFieldModal: a corrected field loses its refusal (hub#3322)', () => {
  it('a select without options: writing them takes «Add at least one option.» away, and the notice on top', async () => {
    const s = await setup();
    const MISSING = 'Add at least one option.';
    s.net.onApi(() => refusal('invalid_payload', 'options', MISSING));
    await s.type('custom-field-form-name', 'Dye');
    await s.choose('custom-field-form-type', 'select');
    await s.save();
    expect(s.el('custom-field-form-options').errorText).toBe(MISSING);
    await retype(s, 'custom-field-form-options', 'Blonde, Brown');
    expect(s.el('custom-field-form-options').errorText ?? '').toBe('');
    expect(s.el('custom-field-form-options').classList.contains('ion-invalid')).toBe(false);
    expect(s.el('custom-field-form-error')).toBeNull();
  });

  it('a name already taken: another name takes the reason away; refused again, it comes back', async () => {
    const s = await setup();
    const TAKEN = 'There is already a field with that name. Choose another name.';
    s.net.onApi(() => refusal('base.record_field_name_taken', 'name', TAKEN));
    await s.type('custom-field-form-name', 'Dye');
    await s.save();
    expect([s.el('custom-field-form-name').errorText, s.el('custom-field-form-error')]).toEqual([TAKEN, null]);
    await retype(s, 'custom-field-form-name', 'Hair dye');
    expect(s.el('custom-field-form-name').errorText ?? '').toBe('');
    await s.save();
    expect(s.el('custom-field-form-name').errorText).toBe(TAKEN);
  });

  const FIELD_OF: Record<string, string> = {
    name: 'custom-field-form-name',
    field_type: 'custom-field-form-type',
    options: 'custom-field-form-options',
    sort_order: 'custom-field-form-order',
  };
  itTellsTheCorrectedFieldApart(Object.keys(FIELD_OF), async (locale, answer) => {
    const s = await setup(null, locale);
    await s.type('custom-field-form-name', 'Dye');
    await s.choose('custom-field-form-type', 'select');
    return refusingWindow(s, answer, { fieldOf: FIELD_OF, send: s.save });
  });
});

describe('CustomFieldModal with a manager’s approval (BASE-F84)', () => {
  it('an employee’s field goes once more with the manager’s pass, and is created', async () => {
    const s = await setup();
    let calls = 0;
    s.net.onApi(() => (calls++ === 0 ? Response.json(asksApproval('base.record_field.create', 'Create a custom field'), { status: 403 }) : json(DYE, 201)));
    await s.type('custom-field-form-name', 'Dye');
    await s.save();
    await approvalSettled();
    expect(approvalDialog.questions.map((question) => question.label)).toEqual(['Create a custom field']);
    expect(s.net.api.map((call) => sent(call).path)).toEqual(['/api/custom-fields', '/api/custom-fields']);
    expect(toastSuccess).toHaveBeenCalledWith('Field created');
  });

  it('an employee’s change goes once more with the manager’s pass', async () => {
    const s = await setup(DYE);
    let calls = 0;
    s.net.onApi(() => (calls++ === 0 ? Response.json(asksApproval('base.record_field.update', 'Change a custom field'), { status: 403 }) : json(DYE)));
    await s.save();
    await approvalSettled();
    expect(approvalDialog.questions.map((question) => question.label)).toEqual(['Change a custom field']);
    expect(s.net.api.map((call) => sent(call).path)).toEqual(['/api/custom-fields/update', '/api/custom-fields/update']);
    expect(toastSuccess).toHaveBeenCalledWith('Field updated');
  });
});

describe('CustomFieldModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('custom-field-form'),
      change: () => s.type('custom-field-form-name', 'Dye'),
      restore: () => s.type('custom-field-form-name', ''),
    });
  });
});
