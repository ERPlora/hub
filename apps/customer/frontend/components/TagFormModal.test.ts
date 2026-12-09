// «New tag» and «Edit · {name}» (CUSTOMER-F28): Name and Color; editing adds «Active». A name taken
// by another active tag is said under «Name».
import { toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { approvalDialog, approvalSettled, asksApproval } from '../__tests__/approval-dialog';
import { itTellsTheCorrectedFieldApart, refusingWindow } from '../../../../base/frontend/__tests__/same-words-refusal';
import { flush, json, mountCustomer, refusal, sent } from '../__tests__/mount-customer';
import type { TagRow } from '../operations/tags';
import TagFormModal from './TagFormModal.vue';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../__tests__/approval-dialog')).ionicWithApprovalDialog(importOriginal));
beforeEach(() => {
  approvalDialog.reset();
});

const LOYAL: TagRow = { id: 't1', name: 'Loyal', color: 'success', is_active: true, customer_count: 2 };
const TAKEN = 'There is already a tag with that name. Choose another name.';

async function setup(tag: TagRow | null = null, locale: 'en' | 'es' = 'en') {
  const open = ref(true);
  const Host = defineComponent({ setup: () => () => h(TagFormModal, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), tag }) });
  const m = await mountCustomer(Host, { attachTo: document.body, locale });
  await flush();
  const el = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement & { value?: unknown; disabled?: boolean; errorText?: string; checked?: boolean };
  async function type(id: string, value: string) {
    el(id).value = value;
    el(id).dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  const save = async () => {
    el('customer-tag-form-submit').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flush();
  };
  return { ...m, open, el, type, save };
}

describe('TagFormModal', () => {
  it('«New tag» asks name and color, then creates it', async () => {
    const s = await setup();
    expect(document.querySelector('[data-testid="customer-tag-form"]')?.getAttribute('aria-label')).toBe('New tag');
    expect(s.el('customer-tag-form-active')).toBeNull();
    s.net.onApi(() => json(LOYAL, 201));
    await s.type('customer-tag-form-name', 'Loyal');
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/tags', body: { name: 'Loyal', color: 'primary' } });
    expect(toastSuccess).toHaveBeenCalledWith('Tag created');
    expect(s.open.value).toBe(false);
  });

  it('«Edit · {name}» adds «Active» and updates it', async () => {
    const s = await setup(LOYAL);
    expect(document.querySelector('[data-testid="customer-tag-form"]')?.getAttribute('aria-label')).toBe('Edit · Loyal');
    s.net.onApi(() => json(LOYAL));
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/tags/update', body: { id: 't1', name: 'Loyal', color: 'success', is_active: true } });
    expect(toastSuccess).toHaveBeenCalledWith('Tag updated');
  });

  it('a name already taken is said under «Name»', async () => {
    const s = await setup();
    s.net.onApi(() => refusal(409, 'customer.tag_name_taken', TAKEN, { name: TAKEN }));
    await s.type('customer-tag-form-name', 'Loyal');
    await s.save();
    expect(s.el('customer-tag-form-name').errorText).toBe(TAKEN);
  });
});

describe('TagFormModal with a manager’s approval (BASE-F84)', () => {
  it('an employee’s tag goes once more with the manager’s pass, and is created', async () => {
    const s = await setup();
    let calls = 0;
    s.net.onApi(() => (calls++ === 0 ? Response.json(asksApproval('customer.tag.create', 'Create a customer tag'), { status: 403 }) : json(LOYAL, 201)));
    await s.type('customer-tag-form-name', 'Loyal');
    await s.save();
    await approvalSettled();
    expect(approvalDialog.questions.map((question) => question.label)).toEqual(['Create a customer tag']);
    expect(s.net.api.map((call) => sent(call).path)).toEqual(['/api/customer/tags', '/api/customer/tags']);
    expect(toastSuccess).toHaveBeenCalledWith('Tag created');
  });

  it('an employee’s change goes once more with the manager’s pass', async () => {
    const s = await setup(LOYAL);
    let calls = 0;
    s.net.onApi(() => (calls++ === 0 ? Response.json(asksApproval('customer.tag.update', 'Change a customer tag'), { status: 403 }) : json(LOYAL)));
    await s.type('customer-tag-form-name', 'Loyal');
    await s.save();
    await approvalSettled();
    expect(approvalDialog.questions.map((question) => question.label)).toEqual(['Change a customer tag']);
    expect(s.net.api.map((call) => sent(call).path)).toEqual(['/api/customer/tags/update', '/api/customer/tags/update']);
    expect(toastSuccess).toHaveBeenCalledWith('Tag updated');
  });
});

describe('TagFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('customer-tag-form'),
      change: () => s.type('customer-tag-form-name', 'Loyal'),
      restore: () => s.type('customer-tag-form-name', ''),
    });
  });
});

// CUSTOMER-F28, hub#3322: a refused field's reason goes as soon as that field is corrected, told apart by its name.
describe('TagFormModal: a corrected field loses its refusal (hub#3322)', () => {
  it('a name already taken: another name takes the reason away', async () => {
    const s = await setup();
    s.net.onApi(() => refusal(409, 'customer.tag_name_taken', TAKEN, { name: TAKEN }));
    await s.type('customer-tag-form-name', 'Loyal');
    await s.save();
    expect(s.el('customer-tag-form-name').errorText).toBe(TAKEN);
    s.el('customer-tag-form-name').dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('customer-tag-form-name', 'Very loyal');
    expect(s.el('customer-tag-form-name').errorText ?? '').toBe('');
  });

  const FIELD_OF: Record<string, string> = { name: 'customer-tag-form-name', color: 'customer-tag-form-color' };
  itTellsTheCorrectedFieldApart(Object.keys(FIELD_OF), async (locale, answer) => {
    const s = await setup(null, locale);
    await s.type('customer-tag-form-name', 'Loyal');
    return refusingWindow({ net: s.net, field: (key) => s.el(FIELD_OF[key]), send: s.save, settle: flush }, answer);
  });
});
