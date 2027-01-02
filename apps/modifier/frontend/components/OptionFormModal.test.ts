// MODIFIER-F04: «Add option» asks for Name, «Kitchen ticket name», «Supplement (PLN)» (in the business's
// currency, its country's: the code says which; negative is a discount; empty or 0, free), «Own tax category» (searched in Taxes; empty = the dish's), «Chosen by
// default» and Order, with «Create»; Edit opens «Editing option — {name}» with «Save», which sends only
// what changed (an emptied tax category gives the dish's back). A supplement that is not an amount is
// never sent; the server's refusals go under their field.
import { Combo } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { formsOfTheScreens } from '../../../../frontend/__tests__/operation-forms';
import type { Business } from '../../../../base/frontend/operations/business';
import type { GroupOut, OptionOut } from '../operations';
import { expectSaveWaitsForMoney, expectWindowSaysMoneyUnreadable } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { business, click, ionChecked, ionValue, JAPANESE, KUWAITI, mountModifier, POLISH, settle } from '../__tests__/mount-modifier';
import OptionFormModal from './OptionFormModal.vue';

type Control = HTMLElement & {
  label?: string;
  value?: unknown;
  checked?: boolean;
  errorText?: string;
  helperText?: string;
  disabled?: boolean;
  maxlength?: number;
};

afterEach(() => formsOfTheScreens());

const DRINKS = { id: 'g1', name: 'Drinks' } as GroupOut;
const SODA: OptionOut = {
  id: 'o1',
  group_id: 'g1',
  group_name: 'Drinks',
  name: 'Soda',
  kitchen_name: 'SODA',
  price_delta: 250,
  tax_category_key: 'product.generic',
  tax_category_name: 'Product — generic',
  is_default: false,
  sort_order: 1,
  allergens: [],
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
};

/** The form, opened once the business (`base.business.get`) has answered `owner`: one in Spain, in euros, unless a test
 *  says another. `null`: it has not answered and the stream is not open yet (the test opens it with `live()`); «Save»
 *  waits for it (hub#918). */
async function setup(option: OptionOut | null = null, locale: 'en' | 'es' = 'en', owner: Business | null = business()) {
  const m = await mountModifier(OptionFormModal, { props: { open: false, group: DRINKS, option }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  if (owner) {
    await m.live();
    await m.result('base.business.get', owner);
  }
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`modifier-option-form-${name}`) as Control;
  const save = () => m.inDoc('modifier-option-form-submit') as Control;
  const tax = () => m.wrapper.findComponent(Combo);
  return { ...m, field, save, tax };
}

const TOO_MANY_DEFAULTS = 'This group has more options chosen by default than its maximum.';

/** «Mustard», switched on as chosen by default, is created, and the server refuses it under `fields`. */
async function createADefaultTooMany(s: Awaited<ReturnType<typeof setup>>, fields: Record<string, string> = { is_default: TOO_MANY_DEFAULTS }) {
  s.answer(409, { error: { code: 'modifier.too_many_defaults', message: TOO_MANY_DEFAULTS, fields } });
  await ionValue(s.field('name'), 'Mustard', 'ionInput');
  await ionChecked(s.field('is_default'), true);
  await click(s.save());
}

describe('OptionFormModal: New option', () => {
  it('asks for name, kitchen name, supplement, own tax category, default and order', async () => {
    const s = await setup();
    expect(s.inDoc('modifier-option-form')?.getAttribute('aria-label')).toBe('New option');
    expect(['name', 'kitchen_name', 'price_delta', 'sort_order'].map((name) => s.field(name).label)).toEqual([
      'Name',
      'Kitchen ticket name',
      'Supplement (EUR)',
      'Order',
    ]);
    expect(s.field('price_delta').helperText).toBe('Negative is a discount; empty or 0, free.');
    expect([s.tax().props('label'), s.tax().props('placeholder'), s.tax().props('helperText')]).toEqual([
      'Own tax category',
      "The dish's",
      "Only if it taxes differently from the dish; empty = the dish's.",
    ]);
    expect(s.field('is_default').textContent).toContain('Chosen by default');
    expect(await markedOnPress(s.save())).toEqual(['name']);
  });

  it('sends modifier.option.create in its group, the supplement in signed cents, and closes', async () => {
    const s = await setup();
    s.answer(201, SODA);
    await ionValue(s.field('name'), 'No bread', 'ionInput');
    await ionValue(s.field('price_delta'), '-0,50', 'ionInput');
    await ionChecked(s.field('is_default'), true);
    await click(s.save());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/modifier/options',
        query: {},
        body: { group_id: 'g1', name: 'No bread', kitchen_name: '', price_delta: -50, tax_category_key: '', is_default: true, sort_order: 0, allergens: [] },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('its own tax category is the key picked in Taxes; an empty supplement is free', async () => {
    const s = await setup();
    s.answer(201, SODA);
    await ionValue(s.field('name'), 'Soda', 'ionInput');
    s.tax().vm.$emit('update:modelValue', { id: 'product.generic', label: 'Product — generic · 21%' });
    await settle();
    await click(s.save());
    expect((s.sent()[0].body as Record<string, unknown>).tax_category_key).toBe('product.generic');
    expect((s.sent()[0].body as Record<string, unknown>).price_delta).toBe(0);
  });

  it('a supplement that is not an amount says so and is never sent', async () => {
    const s = await setup();
    await ionValue(s.field('name'), 'Soda', 'ionInput');
    await ionValue(s.field('price_delta'), 'abc', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([]);
    expect(s.field('price_delta').errorText).toBe('This is not an amount. Type a figure, for example 1.50, or -0.50 for a discount.');
  });

  it('the server’s refusal goes under its field', async () => {
    const s = await setup();
    const message = 'An option with its own tax category is billed on a line of its own: its supplement must be more than zero.';
    s.answer(422, { error: { code: 'invalid_field', message, fields: { price_delta: message } } });
    await ionValue(s.field('name'), 'Soda', 'ionInput');
    s.tax().vm.$emit('update:modelValue', { id: 'product.generic', label: 'Product — generic' });
    await settle();
    await click(s.save());
    expect(s.field('price_delta').errorText).toBe(message);
  });
  it('more defaults than the group’s maximum is said under «Chosen by default»', async () => {
    const s = await setup();
    await createADefaultTooMany(s);
    expect(s.inDoc('modifier-option-form-is_default-error')?.textContent).toContain(TOO_MANY_DEFAULTS);
  });

  it('switching «Chosen by default» off takes its refusal away at once, before saving again (hub#1437)', async () => {
    const s = await setup();
    await createADefaultTooMany(s);
    expect(s.inDoc('modifier-option-form-is_default-error')).not.toBeNull();
    await ionChecked(s.field('is_default'), false);
    expect(s.inDoc('modifier-option-form-is_default-error')).toBeNull();
    expect(s.sent()).toHaveLength(1);
  });

  it('switching «Chosen by default» takes only its own refusal away: the name’s stays', async () => {
    const s = await setup();
    const taken = 'There is already an option with this name in the group.';
    await createADefaultTooMany(s, { name: taken, is_default: TOO_MANY_DEFAULTS });
    await ionChecked(s.field('is_default'), false);
    expect([s.field('name').errorText, s.inDoc('modifier-option-form-is_default-error')]).toEqual([taken, null]);
  });
});

describe('OptionFormModal: in the business’s currency', () => {
  it('in Poland the supplement is in złoty: the field says PLN, «2,50 zł» is 250 grosze and a euro amount is never sent', async () => {
    const s = await setup(null, 'en', business(POLISH));
    expect(s.field('price_delta').label).toBe('Supplement (PLN)');
    s.answer(201, SODA);
    await ionValue(s.field('name'), 'Cheese', 'ionInput');
    await ionValue(s.field('price_delta'), '2,50 €', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([]);
    expect(s.field('price_delta').errorText).toBe('This is not an amount. Type a figure, for example 1.50, or -0.50 for a discount.');
    await ionValue(s.field('price_delta'), '+2,50 zł', 'ionInput');
    // Leaving the field rewrites it in the page format: the field reads złoty too, not only the save.
    s.field('price_delta').dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
    expect(s.field('price_delta').value).toBe('2.50');
    await click(s.save());
    expect((s.sent()[0].body as Record<string, unknown>).price_delta).toBe(250);
  });

  it('in Spain the field says EUR', async () => {
    const s = await setup(null, 'es', business());
    expect(s.field('price_delta').label).toBe('Suplemento (EUR)');
  });

  it('in yen, without minor units: 150 yen reads «150» and «200» sends 200', async () => {
    const s = await setup({ ...SODA, price_delta: 150 }, 'es', business(JAPANESE));
    expect(s.field('price_delta').value).toBe('150');
    s.answer(200, { ...SODA, price_delta: 200 });
    await ionValue(s.field('price_delta'), '200', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/options/update', query: {}, body: { id: 'o1', price_delta: 200 } }]);
  });
});

describe('OptionFormModal: the business answers after the form opened', () => {
  /** What the money field says in yen, with its examples in yen. */
  const NOT_AMOUNT_IN_YEN = 'This is not an amount. Type a figure, for example 1, or -1 for a discount.';

  it('an untouched supplement is rewritten from the option with the yen’s decimals, and «Save» keeps its scale', async () => {
    const s = await setup({ ...SODA, price_delta: 150 }, 'en', null);
    expect(s.field('price_delta').value).toBe('1.50');
    await s.live();
    await s.result('base.business.get', business(JAPANESE));
    expect(s.field('price_delta').value).toBe('150');
    expect(s.field('price_delta').label).toBe('Supplement (JPY)');
    s.answer(200, { ...SODA, name: 'Cola', price_delta: 150 });
    await ionValue(s.field('name'), 'Cola', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/options/update', query: {}, body: { id: 'o1', name: 'Cola' } }]);
  });

  it('with three decimals an untouched supplement is rewritten in that scale, never saved ten times bigger', async () => {
    const s = await setup({ ...SODA, price_delta: 1500 }, 'en', null);
    expect(s.field('price_delta').value).toBe('15.00');
    await s.live();
    await s.result('base.business.get', business(KUWAITI));
    expect(s.field('price_delta').value).toBe('1.500');
    s.answer(200, { ...SODA, name: 'Cola', price_delta: 1500 });
    await ionValue(s.field('name'), 'Cola', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/options/update', query: {}, body: { id: 'o1', name: 'Cola' } }]);
  });

  it('what the person already typed stays and is read in the business’s currency: «2,50» in Poland is 250 grosze', async () => {
    const s = await setup(null, 'en', null);
    s.answer(201, SODA);
    await ionValue(s.field('name'), 'Bacon', 'ionInput');
    await ionValue(s.field('price_delta'), '2,50', 'ionInput');
    await s.live();
    await s.result('base.business.get', business(POLISH));
    expect(s.field('price_delta').value).toBe('2,50');
    await click(s.save());
    expect((s.sent()[0].body as Record<string, unknown>).price_delta).toBe(250);
  });

  it('«Save» waits in grey for the business’s money: «150» is never sent read without it, then saved at 150 yen (hub#918)', async () => {
    const s = await setup(null, 'en', null);
    await s.live();
    expect(s.field('price_delta').label).toBe('Supplement');
    s.answer(201, { ...SODA, price_delta: 150 });
    await ionValue(s.field('name'), 'Bacon', 'ionInput');
    await ionValue(s.field('price_delta'), '150', 'ionInput');
    // Leaving the field invents no decimals: «150» stays «150», never «150.00» that the yen cannot read.
    s.field('price_delta').dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
    expect(s.field('price_delta').value).toBe('150');
    await expectSaveWaitsForMoney({ ...s, amount: () => s.field('price_delta'), settle }, () => s.result('base.business.get', business(JAPANESE)));
    await click(s.save());
    expect(s.sent().map((call) => (call.body as { price_delta: number }).price_delta)).toEqual([150]);
  });

  it('what the person typed that the yen cannot read stays as typed: the field says so and nothing is sent', async () => {
    const s = await setup({ ...SODA, price_delta: 150 }, 'en', null);
    await ionValue(s.field('price_delta'), '1,75', 'ionInput');
    await s.live();
    await s.result('base.business.get', business(JAPANESE));
    expect(s.field('price_delta').value).toBe('1,75');
    await click(s.save());
    expect(s.sent()).toEqual([]);
    expect(s.field('price_delta').errorText).toBe(NOT_AMOUNT_IN_YEN);
  });

  // hub#945: a supplement typed with its sign cannot be read before the money is known; leaving the field while the
  // window waits must not call it «not an amount». Once the business answers, it is read in its money.
  it.each([
    ['¥150', JAPANESE, 150],
    ['-0,50 zł', POLISH, -50],
  ] as const)('«%s» left before the business says its currency is neither rewritten nor marked, then read in it (hub#945)', async (typed, money, delta) => {
    const s = await setup(null, 'en', null);
    await s.live();
    await ionValue(s.field('name'), 'Bacon', 'ionInput');
    await ionValue(s.field('price_delta'), typed, 'ionInput');
    s.field('price_delta').dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
    const whileWaiting = [s.field('price_delta').value, s.field('price_delta').errorText || undefined];
    s.answer(201, { ...SODA, price_delta: delta });
    await s.result('base.business.get', business(money));
    expect({ whileWaiting, onceAnswered: s.field('price_delta').errorText || undefined }).toEqual({ whileWaiting: [typed, undefined], onceAnswered: undefined });
    await click(s.save());
    expect(s.sent().map((call) => (call.body as { price_delta: number }).price_delta)).toEqual([delta]);
  });
});

describe('OptionFormModal: the rules of its operation’s model', () => {
  type Field = { name: string; max_length: number | null; required: boolean; default: unknown };
  const changed = (changes: Record<string, Partial<Field>>) => (form: { fields: Field[] }) => ({
    ...form,
    fields: form.fields.map((field) => ({ ...field, ...changes[field.name] })),
  });

  it('limits and requires what the server says, and starts a new option as its model does', async () => {
    formsOfTheScreens({
      'modifier.option.create': changed({
        name: { max_length: 80 },
        kitchen_name: { max_length: 60, required: true },
        is_default: { default: true },
        sort_order: { default: 7 },
      }) as never,
    });
    const s = await setup();
    expect([s.field('name').maxlength, s.field('kitchen_name').maxlength]).toEqual([80, 60]);
    expect([s.field('is_default').checked, s.field('sort_order').value]).toEqual([true, '7']);
    expect(await markedOnPress(s.save())).toEqual(['name', 'kitchen_name']);
  });

  it('editing reads the model of the update: an emptied name is marked, an emptied order is sent as 0', async () => {
    const s = await setup(SODA);
    await ionValue(s.field('name'), '', 'ionInput');
    expect(await markedOnPress(s.save())).toEqual(['name']);
    s.answer(200, { ...SODA, sort_order: 0 });
    await ionValue(s.field('name'), 'Soda', 'ionInput');
    await ionValue(s.field('sort_order'), '', 'ionInput');
    await click(s.save());
    expect(s.sent().map((call) => call.body)).toEqual([{ id: 'o1', sort_order: 0 }]);
  });
});

describe('OptionFormModal: Editing option — {name}', () => {
  it('is loaded and sends only what changed; an emptied tax category gives the dish’s back', async () => {
    const s = await setup(SODA);
    expect(s.inDoc('modifier-option-form')?.getAttribute('aria-label')).toBe('Editing option — Soda');
    expect([s.field('name').value, s.field('kitchen_name').value, s.field('price_delta').value]).toEqual(['Soda', 'SODA', '2.50']);
    expect(s.tax().props('modelValue')).toEqual({ id: 'product.generic', label: 'Product — generic' });
    s.answer(200, { ...SODA, tax_category_key: null, price_delta: 0 });
    await ionValue(s.field('price_delta'), '0', 'ionInput');
    s.tax().vm.$emit('update:modelValue', null);
    await settle();
    await click(s.save());
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/modifier/options/update', query: {}, body: { id: 'o1', price_delta: 0, tax_category_key: '' } },
    ]);
  });

  it('speaks Spanish', async () => {
    const s = await setup(SODA, 'es');
    expect(s.inDoc('modifier-option-form')?.getAttribute('aria-label')).toBe('Editando opción — Soda');
    expect(s.field('price_delta').value).toBe('2,50');
    expect(s.field('is_default').textContent).toContain('Elegida por defecto');
  });
});

// hub#938 (MODIFIER-F04): if the business's money cannot be read, the form says so with «Retry» instead of waiting in
// grey without a word, also when it opens after the read had failed (the page read the money on loading).
describe('OptionFormModal: a business whose money cannot be read (hub#938)', () => {
  it.each([false, true])('says so with «Retry»; once the yen arrives «Save» lights up (opened after the failure: %s)', async (late) => {
    const m = await mountModifier(OptionFormModal, { props: { open: !late, group: DRINKS, option: SODA } });
    await m.live();
    const opens = late ? () => m.wrapper.setProps({ open: true }) : undefined;
    await expectWindowSaysMoneyUnreadable(m, 'modifier-option-form-submit', m.sent, opens);
  });
});

describe('OptionFormModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it('editing: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup(SODA);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('modifier-option-form'),
      change: () => ionValue(s.field('name'), 'Cola', 'ionInput'),
      restore: () => ionValue(s.field('name'), SODA.name, 'ionInput'),
    });
  });

  it("the business's money answering after it opened rewrites the supplement, and that is no change", async () => {
    const s = await setup({ ...SODA, price_delta: 150 }, 'en', null);
    const { unsavedChangesIn } = await import('../../../../base/frontend/lib/system-back');
    const overlay = s.inDoc('modifier-option-form')!;
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await s.live();
    await s.result('base.business.get', business(JAPANESE));
    expect(s.field('price_delta').value).toBe('150');
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await ionValue(s.field('price_delta'), '200', 'ionInput');
    expect(unsavedChangesIn(overlay)).toBeDefined();
  });
});

describe('OptionFormModal: fields refused with the same words (hub#888)', () => {
  // A new option: Name, Kitchen ticket name, Supplement, Own tax category (the picker) and Order paint a refusal,
  // each under its own key.
  itTellsTheCorrectedFieldApart(['name', 'kitchen_name', 'price_delta', 'tax_category_key', 'sort_order'], async (locale, refusal) => {
    const s = await setup(null, locale);
    await ionValue(s.field('name'), 'Soda', 'ionInput');
    await ionValue(s.field('price_delta'), '1.50', 'ionInput');
    s.tax().vm.$emit('update:modelValue', { id: 'product.generic', label: 'Product — generic' });
    await settle();
    s.answer(422, refusal);
    return { field: s.field, send: () => click(s.save()), settle };
  }, 'tax_category_key');
});

// MODIFIER-F11: under «Chosen by default», the «Allergens» block with the fourteen, saved with the rest of the option.
describe('OptionFormModal: the allergens the option adds to the dish', () => {
  type Form = Awaited<ReturnType<typeof setup>>;
  const block = (s: Form) => s.inDoc('modifier-option-form-allergens')!;
  const checkboxes = (s: Form) => [...block(s).querySelectorAll<HTMLElement & { checked: boolean }>('ion-checkbox')];
  const marked = (s: Form) => checkboxes(s).filter((checkbox) => checkbox.checked).map((checkbox) => checkbox.textContent?.trim());
  const mark = (s: Form, code: string, checked: boolean) =>
    ionChecked(s.inDoc(`modifier-option-form-allergens-${code}`)?.querySelector('ion-checkbox') ?? null, checked);

  it('comes under «Chosen by default», with its note and the fourteen in the list’s order, none marked on adding', async () => {
    const s = await setup();
    expect(s.field('is_default').compareDocumentPosition(block(s)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(block(s).compareDocumentPosition(s.field('sort_order')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(block(s).querySelector('legend')?.textContent?.trim()).toBe('Allergens');
    expect(block(s).querySelector('.allergen-select__helper')?.textContent?.trim()).toBe('Mark the ones this option adds to the dish.');
    expect(checkboxes(s)).toHaveLength(14);
    expect(checkboxes(s)[0].textContent?.trim()).toBe('Gluten');
    expect(checkboxes(s)[13].textContent?.trim()).toBe('Molluscs');
    expect(marked(s)).toEqual([]);
  });

  it('creates the option with the ones marked, in the list’s order', async () => {
    const s = await setup();
    s.answer(201, { ...SODA, allergens: ['gluten', 'milk'] });
    await ionValue(s.field('name'), 'Cheese', 'ionInput');
    await mark(s, 'milk', true);
    await mark(s, 'gluten', true);
    await click(s.save());
    expect((s.sent()[0].body as Record<string, unknown>).allergens).toEqual(['gluten', 'milk']);
  });

  it('opens an edit with the option’s allergens marked and sends only them when they are what changed', async () => {
    const s = await setup({ ...SODA, allergens: ['milk'] });
    expect(marked(s)).toEqual(['Milk']);
    s.answer(200, { ...SODA, allergens: ['egg', 'milk'] });
    await mark(s, 'egg', true);
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/options/update', query: {}, body: { id: 'o1', allergens: ['egg', 'milk'] } }]);
  });

  it('unmarking the last one sends an empty list, which leaves the option with none', async () => {
    const s = await setup({ ...SODA, allergens: ['mustard'] });
    s.answer(200, SODA);
    await mark(s, 'mustard', false);
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/options/update', query: {}, body: { id: 'o1', allergens: [] } }]);
  });

  it('the server’s refusal of an allergen shows inside the block, and nothing closes', async () => {
    const s = await setup();
    const refused = 'That allergen is not one of the fourteen that must be declared.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields: { allergens: refused } } });
    await ionValue(s.field('name'), 'Cheese', 'ionInput');
    await mark(s, 'milk', true);
    await click(s.save());
    expect(block(s).querySelector('.allergen-select__error')?.textContent?.trim()).toBe(refused);
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('marking another one after the refusal takes the refusal away', async () => {
    const s = await setup();
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields: { allergens: 'Not one of the fourteen.' } } });
    await ionValue(s.field('name'), 'Cheese', 'ionInput');
    await click(s.save());
    expect(block(s).querySelector('.allergen-select__error')).not.toBeNull();
    await mark(s, 'egg', true);
    expect(block(s).querySelector('.allergen-select__error')).toBeNull();
  });

  it('while it saves, the allergens cannot be changed; once saved the window closes', async () => {
    const s = await setup();
    let reply!: (response: Response) => void;
    s.answerBy({ '/api/modifier/options': () => new Promise<Response>((resolve) => (reply = resolve)) });
    await ionValue(s.field('name'), 'Cheese', 'ionInput');
    await mark(s, 'milk', true);
    void click(s.save());
    await settle();
    expect(checkboxes(s).every((checkbox) => (checkbox as HTMLElement & { disabled?: boolean }).disabled === true)).toBe(true);
    reply(new Response(JSON.stringify({ ...SODA, allergens: ['milk'] }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    await settle();
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an allergen marked and not saved asks before the window closes', async () => {
    const s = await setup({ ...SODA, allergens: ['milk'] });
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('modifier-option-form'),
      change: () => mark(s, 'egg', true),
      restore: () => mark(s, 'egg', false),
    });
  });

  it('speaks Spanish', async () => {
    const s = await setup(null, 'es');
    expect(block(s).querySelector('legend')?.textContent?.trim()).toBe('Alérgenos');
    expect(block(s).querySelector('.allergen-select__helper')?.textContent?.trim()).toBe('Marca los que añade esta opción al plato.');
    expect(checkboxes(s)[6].textContent?.trim()).toBe('Leche');
  });
});
