// PRICING-F02 and F03: «New price list» asks for Code and Name (required), Currency (the business's, its
// country's: EUR in Spain, PLN in Poland; flow pricing-business-currency), Tax (Business
// default, Tax included, Tax excluded), Customer group (searched in Customers; empty = no group), From,
// Until and «General list» (not with a group). A row's Edit opens «Editing price list — {name}» and sends
// only what changed (no group = `customer_group_id: null`). Refusals stay in the dialog, under their field.
import { Combo } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { formsOfTheScreens, withFields } from '../../../../frontend/__tests__/operation-forms';
import type { Business } from '../../../../base/frontend/operations/business';
import { business, POLISH, priceList } from '../__tests__/fixtures';
import { click, ionChecked, ionValue, mountPricing, settle } from '../__tests__/mount-pricing';
import PriceListFormModal from './PriceListFormModal.vue';

type Control = HTMLElement & {
  label?: string;
  value?: unknown;
  errorText?: string;
  helperText?: string;
  disabled?: boolean;
  checked?: boolean;
  readonly?: boolean;
  required?: boolean;
  maxlength?: number;
};

afterEach(() => formsOfTheScreens());

/** The dialog open, with the hub's business answered (`null`: it has not answered yet). */
async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', owner: Business | null = business()) {
  const m = await mountPricing(PriceListFormModal, { props: { open: false, priceList: null, ...props }, locale });
  await m.live();
  if (owner) await m.result('base.business.get', owner);
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`pricing-list-form-${name}`) as Control;
  const save = () => m.inDoc('pricing-list-form-submit') as Control;
  const group = () => m.wrapper.findComponent(Combo);
  return { ...m, field, save, group };
}

describe('PriceListFormModal', () => {
  it('asks for every field of a new list and needs code and name', async () => {
    const s = await setup();
    expect(s.inDoc('pricing-list-form')?.getAttribute('aria-label')).toBe('New price list');
    expect(['code', 'name', 'currency', 'tax', 'valid_from', 'valid_until', 'is_default'].map((name) => s.field(name).label ?? s.field(name).textContent?.trim())).toEqual([
      'Code',
      'Name',
      'Currency',
      'Tax',
      'From',
      'Until',
      'General list',
    ]);
    expect([s.field('currency').value, s.field('tax').value]).toEqual(['EUR', 'business']);
    // The days are the app's own calendar (never the device's), and either can be emptied.
    expect(['valid_from', 'valid_until'].map((name) => [s.field(name).readonly, s.field(name).required])).toEqual([[true, false], [true, false]]);
    expect(s.group().props('label')).toBe('Customer group');
    expect(s.save().textContent).toContain('Create');
    expect(await markedOnPress(s.save())).toEqual(['code', 'name']);
    await ionValue(s.field('code'), 'VIP', 'ionInput');
    await ionValue(s.field('name'), 'VIP members', 'ionInput');
    expect(s.save().disabled).toBe(false);
  });

  it('creates the list with what was typed and closes', async () => {
    const s = await setup();
    s.answer(201, priceList());
    await ionValue(s.field('code'), ' VIP ', 'ionInput');
    await ionValue(s.field('name'), ' VIP members ', 'ionInput');
    await ionValue(s.field('currency'), 'usd', 'ionInput');
    await ionValue(s.field('tax'), 'included');
    s.group().vm.$emit('update:modelValue', { id: 'g1', label: 'VIP' });
    await settle();
    await pick(s.field('valid_from'), '2026-07-01');
    await pick(s.field('valid_until'), '2026-08-31');
    expect([s.field('valid_from').value, s.field('valid_until').value]).toEqual(['07/01/2026', '08/31/2026']);
    await click(s.save());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/pricing/price_lists',
        query: {},
        body: {
          code: 'VIP',
          name: 'VIP members',
          currency: 'USD',
          tax_included: true,
          customer_group_id: 'g1',
          valid_from: '2026-07-01',
          valid_until: '2026-08-31',
          is_default: false,
        },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a general list is for everybody: the switch goes off with a group', async () => {
    const s = await setup();
    s.answer(201, priceList({ is_default: true, customer_group_id: null }));
    await ionValue(s.field('code'), 'GEN', 'ionInput');
    await ionValue(s.field('name'), 'General', 'ionInput');
    await ionChecked(s.field('is_default'), true);
    expect(s.field('is_default').helperText).toBe('For every customer. A list with a customer group cannot be general.');
    s.group().vm.$emit('update:modelValue', { id: 'g1', label: 'VIP' });
    await settle();
    expect([s.field('is_default').checked, s.field('is_default').disabled]).toEqual([false, true]);
    expect(s.field('is_default').helperText).toBe('A list with a customer group cannot be general.');
    s.group().vm.$emit('update:modelValue', null);
    await settle();
    await ionChecked(s.field('is_default'), true);
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ code: 'GEN', customer_group_id: null, tax_included: null, is_default: true });
  });

  it('a new list proposes the business’s currency: in Poland PLN, which can be the general one and the euro not', async () => {
    const s = await setup({}, 'en', business(POLISH));
    expect(s.field('currency').value).toBe('PLN');
    expect(s.field('is_default').disabled).toBe(false);
    await ionChecked(s.field('is_default'), true);
    await ionValue(s.field('currency'), 'eur', 'ionInput');
    expect([s.field('is_default').checked, s.field('is_default').disabled]).toEqual([false, true]);
    await ionValue(s.field('currency'), 'pln', 'ionInput');
    expect(s.field('is_default').disabled).toBe(false);
    s.answer(201, priceList({ currency: 'PLN' }));
    await ionValue(s.field('code'), 'VIP', 'ionInput');
    await ionValue(s.field('name'), 'VIP members', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ code: 'VIP', currency: 'PLN' });
  });

  it('until the business answers, the currency is empty and the list cannot be general; the answer fills it', async () => {
    const s = await setup({}, 'en', null);
    expect([s.field('currency').value, s.field('is_default').disabled]).toEqual(['', true]);
    await s.result('base.business.get', business(POLISH));
    await settle();
    expect([s.field('currency').value, s.field('is_default').disabled]).toEqual(['PLN', false]);
  });

  it('what the person typed in Currency stays when the business answers', async () => {
    const s = await setup({}, 'en', null);
    await ionValue(s.field('currency'), 'usd', 'ionInput');
    await s.result('base.business.get', business(POLISH));
    await settle();
    expect(s.field('currency').value).toBe('usd');
  });

  it('an emptied Currency sends none: the server takes the business’s', async () => {
    const s = await setup({}, 'en', business(POLISH));
    s.answer(201, priceList({ currency: 'PLN' }));
    await ionValue(s.field('code'), 'VIP', 'ionInput');
    await ionValue(s.field('name'), 'VIP members', 'ionInput');
    await ionValue(s.field('currency'), ' ', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).not.toHaveProperty('currency');
  });

  it('a general list goes in the business’s currency: the switch goes off with another currency', async () => {
    const s = await setup();
    await ionChecked(s.field('is_default'), true);
    await ionValue(s.field('currency'), 'usd', 'ionInput');
    expect([s.field('is_default').checked, s.field('is_default').disabled]).toEqual([false, true]);
    // Off, it says why under itself: a currency is not something the person can guess.
    expect(s.field('is_default').helperText).toBe("The general list goes in the business's currency (EUR).");
    await ionValue(s.field('currency'), 'eur', 'ionInput');
    expect(s.field('is_default').disabled).toBe(false);
  });

  it('a repeated code is said under its field and what was typed stays', async () => {
    const s = await setup();
    const message = 'A price list with that code already exists. Pick a different code.';
    s.answer(409, { error: { code: 'pricing.duplicate_code', message, fields: { code: message } } });
    await ionValue(s.field('code'), 'VIP', 'ionInput');
    await ionValue(s.field('name'), 'Again', 'ionInput');
    await click(s.save());
    expect(s.field('code').errorText).toBe(message);
    expect(s.field('code').value).toBe('VIP');
  });

  it('«the last day before the first» under Until goes when From is picked again', async () => {
    const s = await setup();
    const backwards = 'The last day cannot be before the first one.';
    s.answer(422, { error: { code: 'invalid_field', message: backwards, fields: { valid_until: backwards } } });
    await ionValue(s.field('code'), 'VIP', 'ionInput');
    await ionValue(s.field('name'), 'VIP members', 'ionInput');
    await pick(s.field('valid_from'), '2026-09-01');
    await pick(s.field('valid_until'), '2026-08-31');
    await click(s.save());
    expect(s.field('valid_until').errorText).toBe(backwards);

    await pick(s.field('valid_from'), '2026-08-01');

    expect(s.field('valid_until').errorText ?? '').toBe('');
  });

  it('edits a list sending only what changed, the group taken off as null', async () => {
    const s = await setup({ priceList: priceList({ tax_included: false, valid_from: '2026-07-01' }) });
    expect(s.inDoc('pricing-list-form')?.getAttribute('aria-label')).toBe('Editing price list — VIP members');
    expect(s.inDoc('pricing-list-form-is_default')).toBeNull();
    expect([s.field('code').value, s.field('tax').value, picked(s.field('valid_from'))]).toEqual(['VIP', 'excluded', '2026-07-01']);
    expect(s.group().props('modelValue')).toEqual({ id: 'g1', label: 'VIP' });
    expect(s.save().textContent).toContain('Save');
    s.answer(200, priceList());
    await ionValue(s.field('name'), 'VIP club', 'ionInput');
    s.group().vm.$emit('update:modelValue', null);
    await settle();
    await pick(s.field('valid_from'), '');
    await click(s.save());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/pricing/price_lists/update',
        query: {},
        body: { id: 'l1', name: 'VIP club', customer_group_id: null, valid_from: null },
      },
    ]);
  });

  it('a group deleted in Customers is named as such in the picker', async () => {
    const s = await setup({ priceList: priceList({ customer_group_id: 'g9', customer_group_name: null }) });
    expect(s.group().props('modelValue')).toEqual({ id: 'g9', label: 'Deleted group' });
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    expect(s.inDoc('pricing-list-form')?.getAttribute('aria-label')).toBe('Nueva tarifa');
    expect([s.field('currency').label, s.field('tax').label]).toEqual(['Divisa', 'Impuesto']);
  });
});

describe('PriceListFormModal: fields refused with the same words (hub#888)', () => {
  /** Each field of the window by the key the server refuses it under. */
  const TESTID: Record<string, string> = {
    code: 'code',
    customer_group_id: 'group',
    name: 'name',
    currency: 'currency',
    tax_included: 'tax',
    valid_from: 'valid_from',
    valid_until: 'valid_until',
  };
  itTellsTheCorrectedFieldApart(Object.keys(TESTID), async (locale, refusal) => {
    const s = await setup({}, locale);
    await ionValue(s.field('code'), 'VIP', 'ionInput');
    await ionValue(s.field('name'), 'VIP members', 'ionInput');
    s.answer(422, refusal);
    return { field: (key) => s.field(TESTID[key]), send: () => click(s.save()), settle };
  }, 'tax_included');
});

describe('PriceListFormModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it('editing: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup({ priceList: priceList() });
    const name = s.field('name').value as string;
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('pricing-list-form'),
      change: () => ionValue(s.field('name'), 'Staff prices', 'ionInput'),
      restore: () => ionValue(s.field('name'), name, 'ionInput'),
    });
  });

  it("a new list: the business's currency proposed after it opened is no change; another one asks", async () => {
    const s = await setup({}, 'en', null);
    const { unsavedChangesIn } = await import('../../../../base/frontend/lib/system-back');
    const overlay = s.inDoc('pricing-list-form')!;
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await s.result('base.business.get', business(POLISH));
    await settle();
    expect(s.field('currency').value).toBe('PLN');
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await ionValue(s.field('currency'), 'EUR', 'ionInput');
    expect(unsavedChangesIn(overlay)).toBeDefined();
  });
});

describe('PriceListFormModal: the rules of the model of the operation it sends', () => {
  it('limits and requires what the model of a new list says, and starts general as it does', async () => {
    formsOfTheScreens({
      'pricing.price_list.create': withFields({
        code: { max_length: 20 },
        name: { max_length: 80 },
        currency: { max_length: 4 },
        valid_from: { required: true },
        is_default: { default: true },
      }),
    });
    const s = await setup();
    expect(['code', 'name', 'currency'].map((name) => s.field(name).maxlength)).toEqual([20, 80, 4]);
    expect(s.field('is_default').checked).toBe(true);
    expect(await markedOnPress(s.save())).toEqual(['code', 'name', 'valid_from']);
  });

  it('an edit limits what the model of the edit says, and an emptied name is marked', async () => {
    formsOfTheScreens({ 'pricing.price_list.update': withFields({ name: { max_length: 90 } }) });
    const s = await setup({ priceList: priceList() });
    expect([s.field('code').maxlength, s.field('name').maxlength]).toEqual([50, 90]);
    await ionValue(s.field('name'), '', 'ionInput');
    expect(await markedOnPress(s.save())).toEqual(['name']);
  });
});
