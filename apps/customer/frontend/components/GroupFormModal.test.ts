// «New group» and «Edit · {name}» (CUSTOMER-F27): Name (required), Description and Order, with no colour, which no
// screen shows (a group's colour already saved stays as it is); editing adds «Active». Saved: «Group created» / «Group updated» and the dialog closes. A name taken
// by another active group is said under «Name».
import { toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { defineComponent, h, ref } from 'vue';

import { approvalDialog, approvalSettled, asksApproval, CANCELLED } from '../__tests__/approval-dialog';
import { itTellsTheCorrectedFieldApart, refusingWindow } from '../../../../base/frontend/__tests__/same-words-refusal';
import { flush, json, mountCustomer, refusal, sent } from '../__tests__/mount-customer';
import type { GroupRow } from '../operations/groups';
import GroupFormModal from './GroupFormModal.vue';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../__tests__/approval-dialog')).ionicWithApprovalDialog(importOriginal));
beforeEach(() => {
  approvalDialog.reset();
});

const VIP: GroupRow = { id: 'g1', name: 'VIP', description: 'Best', color: 'warning', sort_order: 2, is_active: true, customer_count: 3 };
const TAKEN = 'There is already a group with that name. Choose another name.';

async function setup(group: GroupRow | null = null, locale: 'en' | 'es' = 'en') {
  const open = ref(true);
  const Host = defineComponent({
    setup: () => () => h(GroupFormModal, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), group }),
  });
  const m = await mountCustomer(Host, { attachTo: document.body, locale });
  await flush();
  const el = <T = HTMLElement & { value?: unknown; disabled?: boolean; errorText?: string; checked?: boolean }>(id: string) =>
    document.querySelector(`[data-testid="${id}"]`) as T;
  async function type(id: string, value: string) {
    const input = el(id);
    input.value = value;
    input.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  async function save() {
    el('customer-group-form-submit').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flush();
  }
  return { ...m, open, el, type, save };
}

describe('GroupFormModal', () => {
  it('«New group»: name, description and order; no colour and no «Active»; «Save» marks a missing name', async () => {
    const s = await setup();
    expect(document.querySelector('[data-testid="customer-group-form"]')?.getAttribute('aria-label')).toBe('New group');
    for (const id of ['name', 'description', 'sort_order']) expect(s.el(`customer-group-form-${id}`), id).not.toBeNull();
    expect(s.el('customer-group-form-is_active')).toBeNull();
    expect(s.el('customer-group-form-color')).toBeNull();
    expect(s.el('customer-group-form-description').tagName, 'a long text, in several lines').toBe('ION-TEXTAREA');
    expect(await markedOnPress(s.el('customer-group-form-submit'))).toEqual(['name']);
  });

  it('an order typed with a comma («1,5») is sent as typed, for the server to refuse under it, never as 0', async () => {
    const s = await setup();
    s.net.onApi(() => json(VIP, 201));
    await s.type('customer-group-form-name', 'VIP');
    await s.type('customer-group-form-sort_order', '1,5');
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({ body: { sort_order: '1,5' } });
  });

  it('creates it, says «Group created» and closes', async () => {
    const s = await setup();
    s.net.onApi(() => json(VIP, 201));
    await s.type('customer-group-form-name', ' VIP ');
    await s.type('customer-group-form-sort_order', '2');
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({
      path: '/api/customer/groups',
      body: { name: 'VIP', description: '', sort_order: 2 },
    });
    expect(sent(s.net.api[0]).body).not.toHaveProperty('color');
    expect(toastSuccess).toHaveBeenCalledWith('Group created');
    expect(s.open.value).toBe(false);
  });

  it('«Edit · {name}» starts from the group, adds «Active», and updates it', async () => {
    const s = await setup(VIP);
    expect(document.querySelector('[data-testid="customer-group-form"]')?.getAttribute('aria-label')).toBe('Edit · VIP');
    expect([s.el('customer-group-form-name').value, s.el('customer-group-form-description').value]).toEqual(['VIP', 'Best']);
    expect([s.el('customer-group-form-is_active').tagName, s.el('customer-group-form-is_active').checked]).toEqual(['ION-TOGGLE', true]);
    s.net.onApi(() => json({ ...VIP, is_active: false }));
    s.el('customer-group-form-is_active').dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    await flush();
    await s.save();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/groups/update', body: { id: 'g1', is_active: false } });
    expect(sent(s.net.api[0]).body, 'the colour it has stays as saved').not.toHaveProperty('color');
    expect(toastSuccess).toHaveBeenCalledWith('Group updated');
  });

  it('a name already taken is said under «Name»; the dialog stays open; another name takes it away (hub#3322)', async () => {
    const s = await setup();
    s.net.onApi(() => refusal(409, 'customer.group_name_taken', TAKEN, { name: TAKEN }));
    await s.type('customer-group-form-name', 'VIP');
    await s.save();
    expect(s.el('customer-group-form-name').errorText).toBe(TAKEN);
    expect(s.el('customer-group-form-error')).toBeNull();
    expect(s.open.value).toBe(true);
    s.el('customer-group-form-name').dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('customer-group-form-name', 'VIP clients');
    expect(s.el('customer-group-form-name').errorText ?? '').toBe('');
    expect(s.el('customer-group-form-name').classList.contains('ion-invalid')).toBe(false);
  });

  it('speaks Spanish', async () => {
    await setup(VIP, 'es');
    expect(document.querySelector('[data-testid="customer-group-form"]')?.getAttribute('aria-label')).toBe('Editar · VIP');
  });
});

describe('GroupFormModal with a manager’s approval (BASE-F84)', () => {
  it('an employee’s group is asked once more with the manager’s pass, and created', async () => {
    const s = await setup();
    let calls = 0;
    s.net.onApi(() => (calls++ === 0 ? Response.json(asksApproval('customer.group.create', 'Create a customer group'), { status: 403 }) : json(VIP, 201)));
    await s.type('customer-group-form-name', 'VIP');
    await s.save();
    await approvalSettled();
    expect(approvalDialog.questions.map((question) => question.label)).toEqual(['Create a customer group']);
    expect(s.net.api.map((call) => sent(call).path)).toEqual(['/api/customer/groups', '/api/customer/groups']);
    expect(toastSuccess).toHaveBeenCalledWith('Group created');
    expect(s.open.value).toBe(false);
  });

  it('an employee’s change goes once more with the manager’s pass', async () => {
    const s = await setup(VIP);
    let calls = 0;
    s.net.onApi(() => (calls++ === 0 ? Response.json(asksApproval('customer.group.update', 'Change a customer group'), { status: 403 }) : json(VIP)));
    await s.save();
    await approvalSettled();
    expect(approvalDialog.questions.map((question) => question.label)).toEqual(['Change a customer group']);
    expect(s.net.api.map((call) => sent(call).path)).toEqual(['/api/customer/groups/update', '/api/customer/groups/update']);
    expect(toastSuccess).toHaveBeenCalledWith('Group updated');
  });

  it('«Cancel» on the approval sends nothing more, says why and the dialog stays open with what was typed', async () => {
    const s = await setup();
    approvalDialog.answer = CANCELLED;
    s.net.onApi(() => Response.json(asksApproval('customer.group.create', 'Create a customer group'), { status: 403 }));
    await s.type('customer-group-form-name', 'VIP');
    await s.save();
    await approvalSettled();
    await flush();
    expect(s.net.api).toHaveLength(1);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(s.open.value).toBe(true);
    expect(s.el('customer-group-form-error')?.textContent).toContain('This needs a manager’s approval.');
    expect(s.el('customer-group-form-name').value).toBe('VIP');
  });
});

describe('GroupFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('customer-group-form'),
      change: () => s.type('customer-group-form-name', 'VIP'),
      restore: () => s.type('customer-group-form-name', ''),
    });
  });
});

// CUSTOMER-F27, hub#3322: a refused field's reason goes as soon as that field is corrected, told apart by its name.
describe('GroupFormModal: a corrected field loses its refusal (hub#3322)', () => {
  const FIELD_OF: Record<string, string> = {
    name: 'customer-group-form-name',
    description: 'customer-group-form-description',
    sort_order: 'customer-group-form-sort_order',
  };
  itTellsTheCorrectedFieldApart(Object.keys(FIELD_OF), async (locale, answer) => {
    const s = await setup(null, locale);
    await s.type('customer-group-form-name', 'VIP');
    return refusingWindow(s, answer, { fieldOf: FIELD_OF, send: s.save });
  });
});
