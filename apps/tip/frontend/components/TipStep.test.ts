// The «Tip» row of Sales' charge sheet (TIP-F02, TIP-F04): with tips on, «No tip», the payment method's three
// suggestions with the tip each comes to, «Other amount» and, in cash with change, «Keep the change», and who the tip is
// for; it says what it adds to the payment being taken, starts again for the next one, and once the sale is charged
// records the tip of each payment that carries one, once per attempt.
import { ChoiceButton, ChoiceGroup } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, errorFrame, flush, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import type { Added, StepPart } from '../../../sale/frontend/lib/checkout/steps';
import { plain } from '../../../sale/frontend/lib/format';
import type { SaleOut } from '../../../../frontend/generated/operation-types/sale';
import { mountTip } from '../__tests__/mount-tip';
import type { SuggestionOut } from '../../../../frontend/generated/operation-types/tip';
import TipStep from './TipStep.vue';

const OP = 'tip.suggestion.get';
const CARD = { id: 'm-card', display_name: 'Card', type: 'card' as const, requires_change: false };
const CASH = { id: 'm-cash', display_name: 'Cash', type: 'cash' as const, requires_change: true };

const ON: SuggestionOut = {
  enabled: true,
  allow_custom: true,
  preselected: 2,
  suggestions: [
    { percent: 3, amount: 30 },
    { percent: 5, amount: 50 },
    { percent: null, amount: 200 },
  ],
  member_name: 'Bea Ruiz',
};

/** What the charge reads with tips off: nothing to propose. */
const OFF: SuggestionOut = { ...ON, enabled: false, suggestions: [], member_name: '' };

const SALE = {
  id: 's1',
  number: '20261125-0001',
  payments: [{ id: 'p1', position: 0, method_id: 'm-card', method_name: 'Card', method_type: 'card', amount: 1000, extra: 50 }],
} as unknown as SaleOut;

async function setup(read: SuggestionOut | null = ON, props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountTip(TipStep, { props: { total: 900, discount: 100, method: CARD, tendered: 0, payment: 1, locked: false, ...props }, locale });
  await m.live();
  if (read) await m.result(OP, read);
  const added = () => m.wrapper.emitted<[Added]>('update:added')?.at(-1)?.[0];
  const choice = (testid: string) => m.find(testid).element as HTMLElement;
  const said = (testid: string) => plain(m.find(testid).text());
  const pressed = () =>
    m.wrapper.findAll('[aria-pressed="true"]').map((button) => button.attributes('data-testid'));
  const record = (parts: StepPart[] = [{ position: 0, method_id: 'm-card', amount: 50 }]) =>
    (m.wrapper.vm as unknown as { afterCharge: (s: SaleOut, k: string, p: StepPart[]) => Promise<void> }).afterCharge(SALE, 'sale-key', parts);
  return { ...m, added, choice, said, pressed, record };
}

/** «Other amount» chosen and `text` typed in its field: it adds that. */
async function otherAmount(s: Awaited<ReturnType<typeof setup>>, text: string, cents: number): Promise<void> {
  await click(s.choice('tip-step-custom'));
  await ionValue(s.find('tip-step-amount').element, text, 'ionInput');
  expect(s.added()?.amount).toBe(cents);
}

/** The row is not painted and adds nothing to the charge. */
function expectGone(s: Awaited<ReturnType<typeof setup>>): void {
  expect(s.find('tip-step').exists()).toBe(false);
  expect(s.added()).toEqual({ amount: 0, label: 'Tip', issue: '' });
}

describe('TipStep: what it reads', () => {
  it('asks the suggestions of the method chosen on the check’s total before discounts', async () => {
    const s = await setup(null);
    expect(s.params(OP)).toEqual([{ method_id: 'm-card', total: 1000 }]);
  });

  it('and who the tip is for, with whoever serves the check', async () => {
    const s = await setup(null, { staffId: 'm-bea' });
    expect(s.params(OP)).toEqual([{ method_id: 'm-card', total: 1000, staff_id: 'm-bea' }]);
  });

  it('while they load: says so and adds nothing', async () => {
    const s = await setup(null);
    expect(s.find('tip-step-loading').text()).toBe('Loading the tips…');
    expect(s.added()).toEqual({ amount: 0, label: 'Tip', issue: '' });
  });

  it('says it is ready once its suggestions are read, so that the sheet paints it with its tenders', async () => {
    const s = await setup(null);
    expect(s.wrapper.emitted('ready')).toBeUndefined();
    await s.result(OP, ON);
    expect(s.wrapper.emitted('ready')).toEqual([[]]);
  });

  it('a read that fails is ready too: its words show', async () => {
    const s = await setup(null);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'tip.boom'));
    await flush();
    expect(s.wrapper.emitted('ready')).toEqual([[]]);
  });

  it('a read that fails says the server’s words with «Retry», which asks again', async () => {
    const s = await setup(null);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'tip.boom'));
    await flush();
    expect(s.find('tip-step-error').text()).toContain('msg tip.boom');
    const streams = s.net.streams.length;
    await click(s.choice('tip-step-retry'));
    await s.reopen();
    expect(s.net.streams.length).toBe(streams + 1);
  });

  it('with tips off: paints nothing and adds nothing', async () => {
    expectGone(await setup(OFF));
  });
});

describe('TipStep: how the row is laid out', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('one group of choices named «Tip», a choice button per option, and who it is for under them', async () => {
    const s = await setup(ON, { method: CASH });
    const group = s.wrapper.findComponent(ChoiceGroup);
    expect(group.props('label')).toBe('Tip');
    expect(group.findAllComponents(ChoiceButton).map((choice) => choice.attributes('data-testid'))).toEqual([
      'tip-step-none',
      'tip-step-suggestion-0',
      'tip-step-suggestion-1',
      'tip-step-suggestion-2',
      'tip-step-custom',
      'tip-step-change',
    ]);
    expect(group.find('.choice-group__below [data-testid="tip-step-for"]').exists()).toBe(true);
  });

  it('in the one column of a phone’s or an upright tablet’s sheet, the options take one line that slides (hub#4516)', async () => {
    // Two rows of options pushed the last keys of the cash keypad under «Charge» on a low phone.
    const oneColumn = (narrow: boolean) =>
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: narrow && query === '(max-width: 820px)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    oneColumn(true);
    expect((await setup()).wrapper.findComponent(ChoiceGroup).props('slide')).toBe(true);
    oneColumn(false);
    expect((await setup()).wrapper.findComponent(ChoiceGroup).props('slide')).toBe(false);
  });

  it('the amount of «Other amount» goes under the options too', async () => {
    const s = await setup();
    await click(s.choice('tip-step-custom'));
    expect(s.wrapper.findComponent(ChoiceGroup).find('.choice-group__below [data-testid="tip-step-amount"]').exists()).toBe(true);
  });
});

describe('TipStep: choosing the tip', () => {
  it('offers «No tip», each suggestion with the tip it comes to and «Other amount», opening on the one marked', async () => {
    const s = await setup();
    expect(s.find('tip-step-none').text()).toBe('No tip');
    expect(s.said('tip-step-suggestion-0')).toBe('3% · €0.30');
    expect(s.find('tip-step-suggestion-2').text()).toBe('€2.00');
    expect(s.find('tip-step-custom').text()).toBe('Other amount');
    expect(s.pressed()).toEqual(['tip-step-suggestion-1']);
    expect(s.added()).toEqual({ amount: 50, label: 'Tip', issue: '' });
  });

  it('a tap chooses: a suggestion adds its tip, «No tip» adds nothing', async () => {
    const s = await setup();
    await click(s.choice('tip-step-suggestion-2'));
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-suggestion-2'], 200]);
    await click(s.choice('tip-step-none'));
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-none'], 0]);
  });

  it('another amount is typed in the money field; one that does not read stops the charge with its words', async () => {
    const s = await setup();
    await click(s.choice('tip-step-custom'));
    expect(s.added()?.amount).toBe(0);
    await ionValue(s.find('tip-step-amount').element, '2,50', 'ionInput');
    expect(s.added()).toEqual({ amount: 250, label: 'Tip', issue: '' });
    await ionValue(s.find('tip-step-amount').element, 'abc', 'ionInput');
    expect(s.added()).toEqual({ amount: 0, label: 'Tip', issue: 'Write the tip as an amount.' });
  });

  it('without another amount allowed, only the suggestions and «No tip»', async () => {
    const s = await setup({ ...ON, allow_custom: false });
    expect(s.find('tip-step-custom').exists()).toBe(false);
  });

  it('another method keeps an amount chosen and its percentages follow the total', async () => {
    const s = await setup();
    await click(s.choice('tip-step-suggestion-2'));
    await s.wrapper.setProps({ method: CASH });
    await s.reopen();
    await s.result(OP, { ...ON, suggestions: [{ percent: 10, amount: 100 }, { percent: null, amount: 100 }, { percent: null, amount: 500 }] }, { method_id: 'm-cash' });
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-custom'], 200]);
  });

  it('a suggestion tapped before the other method’s arrive was made on the list in view: it is rechosen by its amount', async () => {
    const s = await setup(ON, { method: CARD });
    await s.wrapper.setProps({ method: CASH });
    await s.reopen();
    await click(s.choice('tip-step-suggestion-2'));
    const amounts = [100, 200, 300].map((amount) => ({ percent: null, amount }));
    await s.result(OP, { ...ON, suggestions: amounts }, { method_id: 'm-cash' });
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-suggestion-1'], 200]);
  });

  it('the same method’s suggestions read again keep what was chosen, with the tip it comes to now', async () => {
    const s = await setup();
    await click(s.choice('tip-step-suggestion-0'));
    await s.result(OP, { ...ON, suggestions: [{ percent: 3, amount: 60 }, { percent: 5, amount: 100 }, { percent: null, amount: 200 }] });
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-suggestion-0'], 60]);
  });

  it('tips turned off with the sheet open: the row goes and what was typed is not added', async () => {
    const s = await setup();
    await otherAmount(s, '2,50', 250);
    await s.result(OP, OFF);
    expectGone(s);
  });

  it('once the sale is charged nothing changes', async () => {
    const s = await setup(ON, { locked: true });
    const disabled = (testid: string) => (s.choice(testid) as HTMLElement & { disabled?: boolean }).disabled;
    expect(['tip-step-none', 'tip-step-suggestion-0', 'tip-step-custom'].map(disabled)).toEqual([true, true, true]);
  });

  it('in Spanish', async () => {
    const s = await setup(ON, {}, 'es');
    expect(s.find('tip-step-none').text()).toBe('Sin propina');
    expect(s.said('tip-step-suggestion-0')).toBe('3 % · 0,30 €');
    expect(s.added()?.label).toBe('Propina');
    expect(s.find('tip-step-for').text()).toBe('Para Bea Ruiz');
  });
});

describe('TipStep: «Keep the change» (TIP-F04)', () => {
  it('in cash it is always there, so the keypad never moves; it can be tapped once what was handed over leaves change', async () => {
    const disabled = (s: Awaited<ReturnType<typeof setup>>) => (s.choice('tip-step-change') as HTMLElement & { disabled?: boolean }).disabled;
    expect((await setup(ON, { method: CARD })).find('tip-step-change').exists()).toBe(false);
    const s = await setup(ON, { method: CASH });
    expect([s.find('tip-step-change').text(), disabled(s)]).toEqual(['Keep the change', true]);
    await s.wrapper.setProps({ tendered: 900 });
    expect(disabled(s)).toBe(true);
    await s.wrapper.setProps({ tendered: 1000 });
    expect(disabled(s)).toBe(false);
    await click(s.choice('tip-step-change'));
    expect([s.pressed(), s.added()]).toEqual([['tip-step-change'], { amount: 100, label: 'Tip', issue: '' }]);
  });

  it('the tip follows what is handed over while it is chosen', async () => {
    const s = await setup(ON, { method: CASH, tendered: 1000 });
    await click(s.choice('tip-step-change'));
    await s.wrapper.setProps({ tendered: 2000 });
    expect(s.added()?.amount).toBe(1100);
  });

  it('another method gives it up for how the row opens with that method', async () => {
    const s = await setup(ON, { method: CASH, tendered: 1000 });
    await click(s.choice('tip-step-change'));
    await s.wrapper.setProps({ method: CARD, tendered: 0 });
    await s.reopen();
    await s.result(OP, ON, { method_id: 'm-card' });
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-suggestion-1'], 50]);
    expect(s.find('tip-step-change').exists()).toBe(false);
  });

  it('tapped in cash before cash’s suggestions arrive, it stays when they do', async () => {
    const s = await setup(ON, { method: CARD });
    await s.wrapper.setProps({ method: CASH, tendered: 1000 });
    await s.reopen();
    await click(s.choice('tip-step-change'));
    await s.result(OP, ON, { method_id: 'm-cash' });
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-change'], 100]);
  });

  it('in Spanish', async () => {
    const s = await setup(ON, { method: CASH, tendered: 1000 }, 'es');
    expect(s.find('tip-step-change').text()).toBe('Quédese el cambio');
  });
});

describe('TipStep: each payment of a split charge', () => {
  it('another payment starts the row again as it opens', async () => {
    const s = await setup();
    await otherAmount(s, '2,50', 250);
    await s.wrapper.setProps({ payment: 2, total: 400 });
    expect([s.pressed(), s.added()?.amount]).toEqual([['tip-step-suggestion-1'], 50]);
    await click(s.choice('tip-step-custom'));
    expect(s.added()).toEqual({ amount: 0, label: 'Tip', issue: '' });
  });

  it('asks the suggestions on the part of the sale the payment pays, before its share of the discounts', async () => {
    const s = await setup();
    await s.wrapper.setProps({ payment: 2, total: 400, discount: 44 });
    expect(s.params(OP).at(-1)).toEqual({ method_id: 'm-card', total: 444 });
  });
});

describe('TipStep: who the tip is for', () => {
  it('is said under the suggestions', async () => {
    const s = await setup();
    expect(s.find('tip-step-for').text()).toBe('For Bea Ruiz');
  });

  it('nobody with a record of the team: unassigned', async () => {
    expect((await setup({ ...ON, member_name: '' })).find('tip-step-for').text()).toBe('Unassigned');
    expect((await setup({ ...ON, member_name: '' }, {}, 'es')).find('tip-step-for').text()).toBe('Sin asignar');
  });
});

describe('TipStep: once the sale is charged', () => {
  it('records the tip with its sale, the payment that charged it and the attempt key of that payment', async () => {
    const s = await setup();
    s.answer(201, { id: 't1', sale_id: 's1', amount: 50, status: 'active' });
    await s.record();
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([
      {
        method: 'POST',
        path: '/api/tip/tips',
        query: {},
        body: { sale_id: 's1', method_id: 'm-card', amount: 50, attempt_key: 'sale-key:0' },
      },
    ]);
  });

  it('with no tip on any payment records nothing', async () => {
    const s = await setup({ ...ON, preselected: 0 });
    await s.record([]);
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([]);
  });

  it('splitting, records the tip of each payment that carries one, with that payment’s method and its own attempt key', async () => {
    const s = await setup();
    s.answer(201, { id: 't1', sale_id: 's1', amount: 50, status: 'active' });
    s.answer(201, { id: 't2', sale_id: 's1', amount: 120, status: 'active' });
    await s.record([
      { position: 1, method_id: 'm-card', amount: 50 },
      { position: 3, method_id: 'm-cash', amount: 120 },
    ]);
    expect(s.sent().filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([
      { sale_id: 's1', method_id: 'm-card', amount: 50, attempt_key: 'sale-key:1' },
      { sale_id: 's1', method_id: 'm-cash', amount: 120, attempt_key: 'sale-key:3' },
    ]);
  });

  it('a tip that is not saved says so with the server’s words', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'tip.cash_register_closed', message: 'The cash register is closed.' } });
    await expect(s.record()).rejects.toThrow('The sale is charged, but the tip has not been saved. The cash register is closed.');
  });

  it('an answer that is lost says only that it was not saved: what a server that fails says is not for the till', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'unavailable', message: 'Upstream is restarting.' } });
    await expect(s.record()).rejects.toThrow(/^The sale is charged, but the tip has not been saved\.$/);
  });
});
