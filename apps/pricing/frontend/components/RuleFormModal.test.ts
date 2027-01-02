// PRICING-F10 and F11: «New discount rule» asks for Code, Name, Type with its value (a percent, an amount
// per unit, buy and free units, or tiers by quantity), what it applies to (with its category, product or
// service searched in Inventory or Services), and Customer group, Minimum quantity, From, Until and
// Priority. A row's Edit opens «Editing rule — {name}» and sends only what changed. Refusals stay in the
// dialog, under their field.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { pick as pickDay, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { expectSaveWaitsForMoney, expectWindowSaysMoneyUnreadable } from '../../../../base/frontend/__tests__/save-waits-for-money';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import { business, JAPANESE, KUWAITI, POLISH, rule } from '../__tests__/fixtures';
import { click, ionValue, MANAGER, mountPricing, SERVICES_OUT_OF_REACH, settle, WITHOUT_SERVICES } from '../__tests__/mount-pricing';
import RuleFormModal from './RuleFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; errorText?: string; disabled?: boolean; readonly?: boolean; required?: boolean };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', session = MANAGER) {
  const m = await mountPricing(RuleFormModal, { props: { open: false, rule: null, ...props }, locale, session });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`pricing-rule-form-${name}`) as Control;
  const save = () => m.inDoc('pricing-rule-form-submit') as Control;
  const combo = (testid: string) =>
    m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === `pricing-rule-form-${testid}`)!;
  async function pick(testid: string, option: { id: string; label: string } | null) {
    combo(testid).vm.$emit('update:modelValue', option);
    await settle();
  }
  return { ...m, field, save, combo, pick };
}

/** The form opened and the business answered its money: in Spain unless `money` says another. */
async function setupAnswered(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', money: Partial<BusinessOut> = {}) {
  const s = await setup(props, locale);
  await s.live();
  await s.result('base.business.get', business(money));
  return s;
}

async function named(s: Awaited<ReturnType<typeof setup>>, code = 'TEN', name = 'Ten off') {
  await ionValue(s.field('code'), code, 'ionInput');
  await ionValue(s.field('name'), name, 'ionInput');
}

describe('RuleFormModal', () => {
  it('asks for a percent by default, for everything, every customer, with priority 100', async () => {
    const s = await setupAnswered();
    expect(s.inDoc('pricing-rule-form')?.getAttribute('aria-label')).toBe('New discount rule');
    expect([s.field('rule_type').value, s.field('applies_to').value, s.field('priority').value]).toEqual(['percent', 'all', '100']);
    expect(s.field('percent').label).toBe('Percent (%)');
    expect((s.field('min_quantity') as Control & { helperText?: string }).helperText).toBe(
      "Counted in the unit of each item's price: kg for one priced per kg.",
    );
    expect(s.combo('target')).toBeUndefined();
    expect(s.combo('group').props('placeholder')).toBe('Every customer');
    // The days are the app's own calendar (never the device's), and either can be emptied.
    expect(['valid_from', 'valid_until'].map((name) => [s.field(name).readonly, s.field(name).required])).toEqual([[true, false], [true, false]]);
    await named(s);
    expect(await markedOnPress(s.save())).toEqual(['percent']);
    await ionValue(s.field('percent'), '12,5', 'ionInput');
    expect(s.save().disabled).toBe(false);
  });

  it('a minimum quantity or a tier that reads two ways («1.250») says so and is not sent until it reads one', async () => {
    const s = await setupAnswered({}, 'es');
    s.answer(201, rule());
    const refuses = async (name: string, typed: string, readings: string) => {
      await ionValue(s.field(name), typed, 'ionInput');
      await click(s.save());
      expect([s.sent().length, s.field(name).errorText]).toEqual([0, expect.stringContaining(readings)]);
    };
    await named(s);
    await ionValue(s.field('percent'), '10', 'ionInput');
    await refuses('min_quantity', '1.250', '«1.250» tanto puede ser 1250 como 1,25');
    await ionValue(s.field('min_quantity'), '1.250,5', 'ionInput');
    await ionValue(s.field('rule_type'), 'tiered');
    await ionValue(s.field('tier-0-percent'), '5', 'ionInput');
    await refuses('tier-0-min_quantity', '2.000', '«2.000» tanto puede ser 2000 como 2');
    await ionValue(s.field('tier-0-min_quantity'), '2000', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ min_quantity: '1250.5', tiers: [{ min_quantity: '2000', percent: '5' }] });
  });

  it('creates a percent rule on a category for a customer group', async () => {
    const s = await setupAnswered();
    s.answer(201, rule());
    await named(s, 'COL', 'Colour 10');
    await ionValue(s.field('percent'), '10', 'ionInput');
    await ionValue(s.field('applies_to'), 'category');
    expect(s.combo('target').props('label')).toBe('Category');
    expect(await markedOnPress(s.save())).toEqual(['category_id']);
    await s.pick('target', { id: 'c1', label: 'Colour' });
    await s.pick('group', { id: 'g1', label: 'VIP' });
    await ionValue(s.field('min_quantity'), '2', 'ionInput');
    await pickDay(s.field('valid_from'), '2026-07-01');
    expect(s.field('valid_from').value).toBe('07/01/2026');
    await ionValue(s.field('priority'), '5', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/pricing/rules',
        query: {},
        body: {
          code: 'COL',
          name: 'Colour 10',
          rule_type: 'percent',
          percent: '10',
          applies_to: 'category',
          category_id: 'c1',
          customer_group_id: 'g1',
          min_quantity: '2',
          valid_from: '2026-07-01',
          valid_until: null,
          priority: 5,
        },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('an amount per unit, buy X get Y and tiers carry their own values', async () => {
    const s = await setupAnswered();
    s.answer(201, rule());
    await named(s, 'FIX', 'Fifty off');
    await ionValue(s.field('rule_type'), 'fixed');
    expect(s.inDoc('pricing-rule-form-percent')).toBeNull();
    await ionValue(s.field('amount'), '0,50', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ rule_type: 'fixed', amount: 50 });
    expect(s.sent()[0].body).not.toHaveProperty('percent');

    const b = await setupAnswered();
    b.answer(201, rule());
    await named(b, 'BOGO', '2x1');
    await ionValue(b.field('rule_type'), 'buy_x_get_y');
    await ionValue(b.field('buy_quantity'), '2', 'ionInput');
    await ionValue(b.field('get_quantity'), '1', 'ionInput');
    await ionValue(b.field('applies_to'), 'service');
    await b.pick('target', { id: 's1', label: 'Haircut' });
    await click(b.save());
    expect(b.sent()[0].body).toMatchObject({ rule_type: 'buy_x_get_y', buy_quantity: 2, get_quantity: 1, applies_to: 'service', service_id: 's1' });

    const v = await setupAnswered();
    v.answer(201, rule());
    await named(v, 'VOL', 'Volume');
    await ionValue(v.field('rule_type'), 'tiered');
    await ionValue(v.field('tier-0-min_quantity'), '3', 'ionInput');
    await ionValue(v.field('tier-0-percent'), '10', 'ionInput');
    await click(v.field('add-tier'));
    await ionValue(v.field('tier-1-min_quantity'), '6', 'ionInput');
    await ionValue(v.field('tier-1-percent'), '15,5', 'ionInput');
    await click(v.save());
    expect(v.sent()[0].body).toMatchObject({
      rule_type: 'tiered',
      tiers: [
        { min_quantity: '3', percent: '10' },
        { min_quantity: '6', percent: '15.5' },
      ],
    });
  });

  it('an amount per unit is typed in the business’s currency: in Poland «0,50 zł», never a euro one', async () => {
    const s = await setupAnswered({}, 'en', POLISH);
    s.answer(201, rule());
    await named(s, 'FIX', 'Fifty off');
    await ionValue(s.field('rule_type'), 'fixed');
    await ionValue(s.field('amount'), '0,50 €', 'ionInput');
    expect(await markedOnPress(s.save())).toEqual(['amount']);
    await ionValue(s.field('amount'), '0,50 zł', 'ionInput');
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ rule_type: 'fixed', amount: 50 });
  });

  it('a refusal is said under its field and what was typed stays', async () => {
    const s = await setupAnswered();
    const message = 'A discount rule with that code already exists. Pick a different code.';
    s.answer(409, { error: { code: 'pricing.duplicate_code', message, fields: { code: message } } });
    await named(s);
    await ionValue(s.field('percent'), '10', 'ionInput');
    await click(s.save());
    expect(s.field('code').errorText).toBe(message);
    expect(s.field('code').value).toBe('TEN');
  });

  it('edits a rule sending only what changed, its new type with its value', async () => {
    const s = await setupAnswered({ rule: rule({ applies_to: 'product', product_id: 'p1', product_name: 'Shampoo', min_quantity: '2.000', valid_until: '2026-08-31' }) });
    expect(s.inDoc('pricing-rule-form')?.getAttribute('aria-label')).toBe('Editing rule — Ten off');
    expect([s.field('percent').value, s.field('min_quantity').value, picked(s.field('valid_until'))]).toEqual(['10', '2', '2026-08-31']);
    expect(s.combo('target').props('modelValue')).toEqual({ id: 'p1', label: 'Shampoo' });
    s.answer(200, rule());
    await ionValue(s.field('name'), 'Ten off shampoo', 'ionInput');
    await pickDay(s.field('valid_until'), '');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/pricing/rules/update', query: {}, body: { id: 'r1', name: 'Ten off shampoo', valid_until: null } }]);

    const f = await setupAnswered({ rule: rule() });
    f.answer(200, rule());
    await ionValue(f.field('rule_type'), 'fixed');
    await ionValue(f.field('amount'), '1', 'ionInput');
    await click(f.save());
    expect(f.sent()[0].body).toEqual({ id: 'r1', rule_type: 'fixed', amount: 100 });
  });

  it('speaks Spanish', async () => {
    const s = await setupAnswered({}, 'es');
    expect(s.inDoc('pricing-rule-form')?.getAttribute('aria-label')).toBe('Nueva regla de descuento');
    expect([s.field('percent').label, s.field('applies_to').label]).toEqual(['Porcentaje (%)', 'Se aplica a']);
  });
});

// «A service» is searched in Services: with it off in the business, or its services out of the person's reach, the
// search could only fail, so it is not offered. «All services» needs no search and stays.
describe('RuleFormModal: a business without Services (hub#4189)', () => {
  const scopes = (s: Awaited<ReturnType<typeof setup>>) =>
    [...s.field('applies_to').querySelectorAll('ion-select-option')].map((option) => (option as HTMLElement & { value?: unknown }).value);
  it('with Services on, it applies to one service among the rest', async () => {
    const s = await setup();
    expect(scopes(s)).toEqual(['all', 'products', 'services', 'category', 'product', 'service']);
  });

  it.each(SERVICES_OUT_OF_REACH)('%s, «A service» is not offered', async (_, session) => {
    const s = await setup({}, 'en', session);
    expect(scopes(s)).toEqual(['all', 'products', 'services', 'category', 'product']);
  });

  it('a rule already made for one service keeps saying so when it is edited', async () => {
    const s = await setup({ rule: rule({ applies_to: 'service', service_id: 's1', service_name: 'Haircut' }) }, 'en', WITHOUT_SERVICES);
    expect(s.field('applies_to').value).toBe('service');
    expect(scopes(s)).toContain('service');
    expect(s.combo('target').props('modelValue')).toMatchObject({ id: 's1', label: 'Haircut' });
  });
});

describe('RuleFormModal: the business answers after the form opened', () => {
  /** What the money field says in yen, with its example in yen. */
  const NOT_AMOUNT_IN_YEN = 'This is not an amount. Type a figure, for example 12.';
  const FIXED = { rule_type: 'fixed' as const, percent: null };

  it('an untouched amount per unit is rewritten from the rule with the yen’s decimals, and «Save» keeps its scale', async () => {
    const s = await setup({ rule: rule({ ...FIXED, amount: 150 }) });
    expect(s.field('amount').value).toBe('1.50');
    await s.live();
    await s.result('base.business.get', business(JAPANESE));
    expect(s.field('amount').value).toBe('150');
    s.answer(200, rule({ ...FIXED, amount: 150, name: 'Ten yen off' }));
    await ionValue(s.field('name'), 'Ten yen off', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/pricing/rules/update', query: {}, body: { id: 'r1', name: 'Ten yen off' } }]);
  });

  it('with three decimals an untouched amount per unit is rewritten in that scale, never saved ten times bigger', async () => {
    const s = await setup({ rule: rule({ ...FIXED, amount: 1500 }) });
    expect(s.field('amount').value).toBe('15.00');
    await s.live();
    await s.result('base.business.get', business(KUWAITI));
    expect(s.field('amount').value).toBe('1.500');
    s.answer(200, rule({ ...FIXED, amount: 1500, name: 'Dinar off' }));
    await ionValue(s.field('name'), 'Dinar off', 'ionInput');
    await click(s.save());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/pricing/rules/update', query: {}, body: { id: 'r1', name: 'Dinar off' } }]);
  });

  it('what the person already typed stays and is read in the business’s currency: «2,50» in Poland is 250 grosze', async () => {
    const s = await setup({});
    s.answer(201, rule());
    await named(s, 'FIX', 'Fifty off');
    await ionValue(s.field('rule_type'), 'fixed');
    await ionValue(s.field('amount'), '2,50', 'ionInput');
    await s.live();
    await s.result('base.business.get', business(POLISH));
    expect(s.field('amount').value).toBe('2,50');
    await click(s.save());
    expect(s.sent()[0].body).toMatchObject({ rule_type: 'fixed', amount: 250 });
  });

  it('what the person typed that the yen cannot read stays as typed: «Save» waits, nothing is sent (never a 0) and the field says why', async () => {
    const s = await setup({ rule: rule({ ...FIXED, amount: 150 }) });
    await ionValue(s.field('amount'), '1,75', 'ionInput');
    await s.live();
    await s.result('base.business.get', business(JAPANESE));
    expect(s.field('amount').value).toBe('1,75');
    expect(await markedOnPress(s.save())).toEqual(['amount']);
    await click(s.save());
    expect(s.sent()).toEqual([]);
    s.field('amount').dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
    expect(s.field('amount').value).toBe('1,75');
    expect(s.field('amount').errorText).toBe(NOT_AMOUNT_IN_YEN);
  });

  // «1500» reads in any money, so alone it would not tell a guard put after the reading: «¥1500» is not an amount until
  // the money is known, and the field must not say so while the window waits.
  it.each(['1500', '¥1500'])(
    'an amount per unit typed before the business answers is never read without it: «Create» waits in grey and the field says nothing, then «%s» is 1500 yen (hub#921)',
    async (typed) => {
      const s = await setup({});
      await named(s, 'FIX', 'Yen off');
      await ionValue(s.field('percent'), '10', 'ionInput');
      expect(s.save().disabled).toBe(true);
      await ionValue(s.field('rule_type'), 'fixed');
      await ionValue(s.field('amount'), typed, 'ionInput');
      s.answer(201, rule({ ...FIXED, amount: 1500 }));
      await s.live();
      await expectSaveWaitsForMoney({ ...s, amount: () => s.field('amount'), settle }, () => s.result('base.business.get', business(JAPANESE)));
      expect([s.field('amount').value, s.field('amount').errorText]).toEqual([typed, undefined]);
      await click(s.save());
      expect(s.sent().map((call) => (call.body as { amount: number }).amount)).toEqual([1500]);
    },
  );

  // hub#945: an amount typed with its sign cannot be read before the money is known; leaving the field while the window
  // waits must not call it «not an amount». Once the business answers, it is read in its money.
  it.each([
    ['¥1500', JAPANESE, 1500],
    ['12,50 zł', POLISH, 1250],
  ] as const)('«%s» left before the business says its currency is neither rewritten nor marked, then read in it (hub#945)', async (typed, money, amount) => {
    const s = await setup({});
    await named(s, 'FIX', 'Sign off');
    await ionValue(s.field('rule_type'), 'fixed');
    await ionValue(s.field('amount'), typed, 'ionInput');
    s.field('amount').dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
    const whileWaiting = [s.field('amount').value, s.field('amount').errorText || undefined];
    s.answer(201, rule({ ...FIXED, amount }));
    await s.live();
    await s.result('base.business.get', business(money));
    expect({ whileWaiting, onceAnswered: s.field('amount').errorText || undefined }).toEqual({ whileWaiting: [typed, undefined], onceAnswered: undefined });
    await click(s.save());
    expect(s.sent().map((call) => (call.body as { amount: number }).amount)).toEqual([amount]);
  });
});

// A percent rule for everything (the form as it opens), and one for a single category, product or service. What it
// applies to and the customer group are Combos, named by the key of the id they send.
describe('RuleFormModal: fields refused with the same words (hub#888)', () => {
  const FIELD_OF: Record<string, string> = { category_id: 'target', product_id: 'target', service_id: 'target', customer_group_id: 'group' };
  const KEYS = ['code', 'name', 'rule_type', 'percent', 'applies_to', 'customer_group_id', 'min_quantity', 'priority', 'valid_from', 'valid_until'];
  itTellsTheCorrectedFieldApart(KEYS, async (locale, refusal) => {
    const s = await setupAnswered({}, locale);
    await named(s);
    await ionValue(s.field('percent'), '10', 'ionInput');
    s.answer(422, refusal);
    return { field: (key) => s.field(FIELD_OF[key] ?? key), send: () => click(s.save()), settle };
  }, 'percent');

  describe.each(['category', 'product', 'service'])('a rule for one %s', (scope) => {
    itTellsTheCorrectedFieldApart([`${scope}_id`, 'customer_group_id', 'percent'], async (locale, refusal) => {
      const s = await setupAnswered({}, locale);
      await named(s);
      await ionValue(s.field('percent'), '10', 'ionInput');
      await ionValue(s.field('applies_to'), scope);
      await s.pick('target', { id: 't1', label: 'Shampoo' });
      s.answer(422, refusal);
      return { field: (key) => s.field(FIELD_OF[key] ?? key), send: () => click(s.save()), settle };
    }, `${scope}_id`);
  });
});

// The server refuses the tiers as a whole (they must rise) on a line of their own under them, not under one tier: any
// change the person makes to the tiers takes that line away at once, and only that line (hub#1448).
describe('RuleFormModal: a refusal of the tiers as a whole', () => {
  const RISING = 'Each tier starts at a higher quantity than the one before.';
  const CODE_TAKEN = 'A discount rule with that code already exists. Pick a different code.';

  async function refusedTiers(fields: Record<string, string> = { tiers: RISING }) {
    const s = await setupAnswered();
    await named(s, 'VOL', 'Volume');
    await ionValue(s.field('rule_type'), 'tiered');
    await ionValue(s.field('tier-0-min_quantity'), '6', 'ionInput');
    await ionValue(s.field('tier-0-percent'), '10', 'ionInput');
    await click(s.field('add-tier'));
    await ionValue(s.field('tier-1-min_quantity'), '3', 'ionInput');
    await ionValue(s.field('tier-1-percent'), '15', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields } });
    await click(s.save());
    const said = () => s.inDoc('pricing-rule-form-tiers')?.textContent ?? '';
    return { ...s, said };
  }

  const CHANGES: [string, (s: Awaited<ReturnType<typeof refusedTiers>>) => Promise<void>][] = [
    ['typing a tier’s quantity', (s) => ionValue(s.field('tier-1-min_quantity'), '12', 'ionInput')],
    ['typing a tier’s percent', (s) => ionValue(s.field('tier-0-percent'), '5', 'ionInput')],
    ['removing a tier', (s) => click(s.field('tier-1-remove'))],
    ['adding a tier', (s) => click(s.field('add-tier'))],
  ];

  it.each(CHANGES)('%s takes it away before saving again', async (_, change) => {
    const s = await refusedTiers();
    expect(s.said()).toContain(RISING);
    await change(s);
    expect(s.said()).not.toContain(RISING);
    expect(s.sent()).toHaveLength(1);
  });

  it('a change to the tiers leaves another field’s refusal under it', async () => {
    const s = await refusedTiers({ code: CODE_TAKEN, tiers: RISING });
    await ionValue(s.field('tier-1-min_quantity'), '12', 'ionInput');
    expect([s.field('code').errorText, s.said().includes(RISING)]).toEqual([CODE_TAKEN, false]);
  });
});

// hub#938 (PRICING-F11): if the business's money cannot be read, the rule says so with «Retry» instead of waiting in grey
// without a word, also when it opens after the read had failed (the page read the money on loading).
describe('RuleFormModal: a business whose money cannot be read (hub#938)', () => {
  it.each([false, true])('says so with «Retry»; once the yen arrives «Save» lights up (opened after the failure: %s)', async (late) => {
    const fixed = rule({ rule_type: 'fixed', percent: null, amount: 1500 });
    const m = await mountPricing(RuleFormModal, { props: { open: !late, rule: fixed } });
    await m.live();
    const opens = late ? () => m.wrapper.setProps({ open: true }) : undefined;
    await expectWindowSaysMoneyUnreadable(m, 'pricing-rule-form-submit', m.sent, opens);
  });
});

describe('RuleFormModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it('editing: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setupAnswered({ rule: rule() });
    const name = s.field('name').value as string;
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('pricing-rule-form'),
      change: () => ionValue(s.field('name'), 'Ten yen off', 'ionInput'),
      restore: () => ionValue(s.field('name'), name, 'ionInput'),
    });
  });

  it("the business's money answering after it opened rewrites the amount, and that is no change", async () => {
    const s = await setup({ rule: rule({ rule_type: 'fixed', percent: null, amount: 150 }) });
    const { unsavedChangesIn } = await import('../../../../base/frontend/lib/system-back');
    const overlay = s.inDoc('pricing-rule-form')!;
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await s.live();
    await s.result('base.business.get', business(JAPANESE));
    expect(s.field('amount').value).toBe('150');
    expect(unsavedChangesIn(overlay)).toBeUndefined();
    await ionValue(s.field('amount'), '200', 'ionInput');
    expect(unsavedChangesIn(overlay)).toBeDefined();
  });
});
