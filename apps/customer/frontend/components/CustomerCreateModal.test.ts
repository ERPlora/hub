// «Add» on the customer list (CUSTOMER-F01): the card's form in a dialog (the product's side panel
// of the table). Only the name is required: «Save» waits for it. Saved, the dialog closes and the
// live list paints the card by itself; refused, the dialog stays open with what was typed and the
// reason under its field (a phone that is not one of its country: F11).
import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { defineComponent, h, ref } from 'vue';

import { itTellsTheCorrectedFieldApart, refusingWindow } from '../../../../base/frontend/__tests__/same-words-refusal';
import { flush, json, mountCustomer, refusal, sent } from '../__tests__/mount-customer';
import CustomerCreateModal from './CustomerCreateModal.vue';

const PHONE_INVALID =
  'Not a valid phone of its country: check the digits or write it with its international prefix (+44…).';

async function setup(locale: 'en' | 'es' = 'en') {
  const open = ref(true);
  const created: unknown[] = [];
  const Host = defineComponent({
    setup: () => () =>
      h(CustomerCreateModal, {
        open: open.value,
        'onUpdate:open': (v: boolean) => (open.value = v),
        onCreated: (c: unknown) => created.push(c),
      }),
  });
  const m = await mountCustomer(Host, { locale, attachTo: document.body });
  await flush();
  const el = (id: string) => document.querySelector<HTMLElement & { value?: string; disabled?: boolean }>(`[data-testid="${id}"]`);
  async function type(id: string, value: string) {
    const input = el(id)!;
    input.value = value;
    input.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  async function save() {
    el('customer-create-submit')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flush();
  }
  return { ...m, open, created, el, type, save };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('CustomerCreateModal', () => {
  it('opens «New customer» with the card form; «Save» marks a missing name', async () => {
    const s = await setup();
    expect(document.querySelector('[data-testid="customer-create"]')?.getAttribute('aria-label')).toBe('New customer');
    expect(s.el('customer-form-name')).not.toBeNull();
    expect(s.el('customer-form-more')).not.toBeNull();
    expect(await markedOnPress(s.el('customer-create-submit'))).toEqual(['name']);
    await s.type('customer-form-name', '   ');
    expect(await markedOnPress(s.el('customer-create-submit'))).toEqual(['name']);
  });

  it('saves the whole card in one call; then closes, says so and hands the card up', async () => {
    const s = await setup();
    s.net.onApi(() => json({ id: 'c9', name: 'Ana' }, 201));
    await s.type('customer-form-name', 'Ana');
    await s.type('customer-form-phone', '600 111 222');
    await s.save();
    expect(s.net.api).toHaveLength(1);
    const call = sent(s.net.api[0]);
    expect([s.net.api[0].init.method, call.path]).toEqual(['POST', '/api/customer/customers']);
    expect(call.body).toMatchObject({ name: 'Ana', phone: '600 111 222', source: 'walk_in', lifecycle_stage: 'lead', preferred_channel: 'none' });
    expect(call.body, 'a day left empty is not sent: the card is made without one').not.toHaveProperty('birthday');
    expect(s.open.value).toBe(false);
    expect(s.created).toEqual([{ id: 'c9', name: 'Ana' }]);
    expect(toastSuccess).toHaveBeenCalledWith('Customer Ana created');
  });

  it('a phone that is not one of its country stays under «Phone», with what was typed, and the dialog open, until it is corrected', async () => {
    const s = await setup();
    s.net.onApi(() => refusal(422, 'customer.phone_invalid', PHONE_INVALID, { phone: PHONE_INVALID }));
    await s.type('customer-form-name', 'Ana');
    await s.type('customer-form-phone', '600111');
    await s.save();
    expect(s.open.value).toBe(true);
    const phone = s.el('customer-form-phone') as HTMLElement & { errorText?: string; value?: string };
    expect(phone.errorText).toBe(PHONE_INVALID);
    expect(phone.classList.contains('ion-invalid')).toBe(true);
    expect(phone.value).toBe('600111');
    expect(s.el('customer-create-error')).toBeNull();
    expect(s.created).toEqual([]);
    // Another phone takes the reason away before «Save» is pressed again (hub#3322).
    phone.dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('customer-form-phone', '+34600111222');
    expect([phone.errorText ?? '', phone.classList.contains('ion-invalid')]).toEqual(['', false]);
  });

  it('a birthday typed without its year and a whole anniversary travel as the card keeps them', async () => {
    const s = await setup('es');
    s.net.onApi(() => json({ id: 'c9', name: 'Ana' }, 201));
    await s.type('customer-form-name', 'Ana');
    await s.type('customer-form-birthday-day', '12');
    await s.type('customer-form-birthday-month', '3');
    for (const [part, value] of [['day', '6'], ['month', '5'], ['year', '2010']]) await s.type(`customer-form-anniversary-${part}`, value);
    await s.save();
    expect(sent(s.net.api[0]).body).toMatchObject({ name: 'Ana', birthday: '--03-12', anniversary: '2010-05-06' });
  });

  it('a refusal that names no field shown is told on top of the form', async () => {
    const s = await setup();
    s.net.onApi(() => refusal(403, 'permission_denied', 'You do not have permission to do that.'));
    await s.type('customer-form-name', 'Ana');
    await s.save();
    expect(s.el('customer-create-error')?.textContent).toContain('You do not have permission to do that.');
    expect(s.open.value).toBe(true);
  });

  it('a lost answer says so and «Save» goes as the same attempt; the next card is another (hub#4292)', async () => {
    const s = await setup('es');
    const keys = () => s.net.api.map((call) => (sent(call).body as { attempt_key: string }).attempt_key);
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await s.type('customer-form-name', 'Ana');
    await s.save();
    expect(s.el('customer-create-error')?.textContent).toContain('No hemos podido confirmar si la ficha se creó. Si vuelves a guardar no se duplicará.');
    s.net.onApi(() => json({ id: 'c9', name: 'Ana' }, 201));
    await s.save();
    s.open.value = true;
    await flush();
    await s.type('customer-form-name', 'Ana');
    await s.save();
    const [lost, retry, next] = keys();
    expect(lost).toMatch(/^customer-[\w-]{36}$/);
    expect(retry).toBe(lost);
    expect(next).not.toBe(lost);
  });

  it('starts empty again the next time it opens', async () => {
    const s = await setup();
    s.net.onApi(() => json({ id: 'c9', name: 'Ana' }, 201));
    await s.type('customer-form-name', 'Ana');
    await s.save();
    s.open.value = true;
    await flush();
    expect(s.el('customer-form-name')!.value).toBe('');
  });

  it('speaks Spanish', async () => {
    await setup('es');
    expect(document.querySelector('[data-testid="customer-create"]')?.getAttribute('aria-label')).toBe('Nuevo cliente');
    expect(document.querySelector('[data-testid="customer-create-submit"]')?.textContent?.trim()).toBe('Guardar');
  });
});

describe('CustomerCreateModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('customer-create'),
      change: () => s.type('customer-form-name', 'Ana'),
      restore: () => s.type('customer-form-name', ''),
    });
  });
});

// CUSTOMER-F01, hub#3322: a refused field's reason goes as soon as that field is corrected, told apart by its name.
describe('CustomerCreateModal: a corrected field loses its refusal (hub#3322)', () => {
  it('a birthday refused under its three boxes: typing in one of them takes the reason away', async () => {
    const s = await setup();
    const NOT_A_DAY = 'Enter a real day: that month does not have it.';
    s.net.onApi(() => refusal(422, 'invalid_payload', 'Check the highlighted details.', { birthday: NOT_A_DAY }));
    await s.type('customer-form-name', 'Ana');
    await s.type('customer-form-birthday-day', '31');
    await s.type('customer-form-birthday-month', '2');
    await s.save();
    expect(s.el('customer-form-birthday')?.textContent).toContain(NOT_A_DAY);
    s.el('customer-form-birthday-day')!.dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('customer-form-birthday-day', '28');
    expect(s.el('customer-form-birthday')?.textContent).not.toContain(NOT_A_DAY);
  });

  // A text field, the country's Combo, a select and the notes, in sight or behind «More details» (it opens when refused).
  const KEYS = ['name', 'phone', 'email', 'tax_id', 'company_name', 'city', 'country', 'lifecycle_stage', 'notes'];
  const FIELD_OF: Record<string, string> = Object.fromEntries(KEYS.map((key) => [key, `customer-form-${key}`]));
  itTellsTheCorrectedFieldApart(Object.keys(FIELD_OF), async (locale, answer) => {
    const s = await setup(locale);
    await s.type('customer-form-name', 'Ana');
    return refusingWindow(s, answer, { fieldOf: FIELD_OF, send: s.save });
  });
});
