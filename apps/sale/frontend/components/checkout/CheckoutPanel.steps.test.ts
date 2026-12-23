// The charge sheet with a step another app adds to it (SALE-F39; the tip of Tips is one): the step sits between the
// amount and the tenders, what it adds is charged with the sale on its payment but apart from it (splitting, on each
// leg), the till gets the sale as soon as it is charged, and the sheet is done with it once the step has recorded its parts. The steps are read with the sheet's other reads, and
// its tenders wait for them the first time: a row that came after the keypad would push it down.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { appComponent } from '../../../../../base/frontend/lib/app-components';
import { click, flush } from '../../__tests__/mount-sale';
import { preview, SALE, setup as setupPanel, STEPS_OP } from './__tests__/checkout-panel';
import { fakeStep, type Recorder } from './__tests__/fake-step';

// The real loader, spied on: each test says which component a step's name brings.
vi.mock('../../../../../base/frontend/lib/app-components', { spy: true });

const TIP = { key: 'tip.tip', app: 'tip', component: 'TipStep' };

/** What the step adds now, and its record of a charged sale. */
const adding = shallowRef({ amount: 50, label: 'Tip', issue: '' });
const record = vi.fn<Recorder>(() => Promise.resolve());
/** Whether the step has what it shows yet. */
const stepReady = shallowRef(true);

const Step = fakeStep('tip-row', { adds: () => adding.value, record, ready: () => stepReady.value });

afterEach(() => {
  adding.value = { amount: 50, label: 'Tip', issue: '' };
  record.mockReset().mockResolvedValue(undefined);
  stepReady.value = true;
});

function loadingStep(): void {
  vi.mocked(appComponent).mockImplementation((_app, name) => (name === 'TipStep' ? () => Promise.resolve({ default: Step }) : undefined));
}

async function setup(options: Parameters<typeof setupPanel>[0] = {}) {
  loadingStep();
  const s = await setupPanel({ steps: null, ...options });
  await s.push(STEPS_OP, { steps: [TIP] });
  await vi.waitFor(() => expect(s.find('tip-row').exists()).toBe(true));
  return s;
}

/** The sheet with the step, charged by card: the server records the sale. */
async function chargedByCard() {
  const s = await setup();
  s.replies({ '/api/sale/sales': [Response.json(SALE)] });
  await click(s.find('sale-checkout-method-m-card').element);
  await click(s.confirm());
  return s;
}

describe('CheckoutPanel: its tenders come with the steps (SALE-F39)', () => {
  const keypad = (s: Awaited<ReturnType<typeof setupPanel>>) => s.find('sale-checkout-keypad').exists();

  it('reads the steps with its other reads, before it can paint its tenders', async () => {
    const s = await setupPanel({ preview: null, steps: null });
    expect(s.params(STEPS_OP)).toEqual([{}]);
  });

  it('with no step, the tenders come as soon as the steps are read, and not before', async () => {
    const s = await setupPanel({ steps: null });
    expect(keypad(s)).toBe(false);
    expect(s.find('sale-checkout-methods-loading').exists()).toBe(true);
    await s.push(STEPS_OP, { steps: [] });
    expect(keypad(s)).toBe(true);
  });

  it('a step still loading is hidden and the tenders wait for it; then both come at once', async () => {
    stepReady.value = false;
    const s = await setup();
    expect((s.find('tip-row').element as HTMLElement).style.display).toBe('none');
    expect(keypad(s)).toBe(false);
    stepReady.value = true;
    await flush();
    expect((s.find('tip-row').element as HTMLElement).style.display).toBe('');
    expect(keypad(s)).toBe(true);
  });

  it('once painted, the tenders stay: a step that comes with the sheet open does not take them away', async () => {
    loadingStep();
    const s = await setupPanel();
    stepReady.value = false;
    await s.push(STEPS_OP, { steps: [TIP] });
    await vi.waitFor(() => expect(s.find('tip-row').exists()).toBe(true));
    expect(keypad(s)).toBe(true);
  });
});

describe('CheckoutPanel: a step of another app (SALE-F39)', () => {
  it('sits between the amount and the tenders with the charge’s total, its discounts, the method chosen and what cash was handed over', async () => {
    const s = await setup({ preview: preview({ discount_amount: 300 }) });
    expect(s.params(STEPS_OP)).toEqual([{}]);
    expect(s.find('tip-row').text()).toBe('4250/300/m-cash/0/1/false/me');
    await s.type('5', '0');
    expect(s.find('tip-row').text()).toBe('4250/300/m-cash/5000/1/false/me');
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.find('tip-row').text()).toBe('4250/300/m-card/0/1/false/me');
  });

  it('and who serves the check, whose the tip is', async () => {
    const s = await setup({ props: { staffId: 's-bea' } });
    expect(s.find('tip-row').text()).toMatch(/\/s-bea$/);
  });

  it('what it adds is said under the amount and charged on the card with the sale, apart from it and named', async () => {
    const s = await setup();
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    expect(s.text('sale-checkout-total')).toBe('€42.50');
    expect(s.text('sale-checkout-added')).toBe('+ €0.50 tip');
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.text('sale-checkout-hint')).toBe('Charge €43.00 on the card terminal, then confirm.');
    expect(s.label()).toBe('Charge €43.00 by card');
    await click(s.confirm());
    expect(s.body().payments).toEqual([{ method_id: 'm-card', extra: 50, extra_label: 'Tip' }]);
  });

  it('in cash, what is handed over covers the sale and what is added, and the change takes both off', async () => {
    const s = await setup();
    await s.type('4', '2', 'dot', '5', '0');
    expect(s.label()).toBe('The amount tendered does not cover the total + €0.50 tip');
    expect(s.text('sale-checkout-block-reason')).toBe('The amount tendered does not cover the total + €0.50 tip');
    await s.type('clear', '5', '0');
    expect(s.text('sale-checkout-change')).toBe('Change €7.00');
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.confirm());
    expect(s.body().payments).toEqual([{ method_id: 'm-cash', tendered: 5000, extra: 50, extra_label: 'Tip' }]);
  });

  it('nothing added: the sheet as always', async () => {
    adding.value = { amount: 0, label: 'Tip', issue: '' };
    const s = await setup();
    expect(s.find('sale-checkout-added').exists()).toBe(false);
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.label()).toBe('Charge €42.50 by card');
  });

  it('a step that cannot be charged as it stands stops the charge with its words', async () => {
    adding.value = { amount: 0, label: 'Tip', issue: 'Write the tip as an amount.' };
    const s = await setup();
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.label()).toBe('Write the tip as an amount.');
    await click(s.confirm());
    expect(s.charges()).toEqual([]);
  });

  it('once charged the till gets the sale at once, the step records its part with it and this attempt’s key, and then the sheet is done', async () => {
    let recorded!: () => void;
    record.mockImplementation(() => new Promise<void>((resolve) => (recorded = resolve)));
    const s = await chargedByCard();
    expect(record).toHaveBeenCalledWith(SALE, s.body().idempotency_key, [{ position: 1, method_id: 'm-card', amount: 50 }]);
    expect(s.find('tip-row').text()).toBe('4250/0/m-card/0/1/true/me');
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
    expect(s.wrapper.emitted('done')).toBeUndefined();
    expect(s.wrapper.emitted('busy')?.at(-1)).toEqual([true]);
    recorded();
    await flush();
    expect(s.wrapper.emitted('done')).toEqual([[SALE]]);
    expect(s.wrapper.emitted('charged')).toHaveLength(1);
    expect(s.wrapper.emitted('busy')?.at(-1)).toEqual([false]);
  });

  it('a step that cannot record keeps the sheet with its words and nothing to charge; the till has the sale already, and «Close» is done with it', async () => {
    record.mockRejectedValue(new Error('The sale is charged, but the tip has not been saved.'));
    const s = await chargedByCard();
    expect(s.find('sale-checkout-steps-failed').text()).toContain('The sale is charged, but the tip has not been saved.');
    expect(s.find('sale-checkout-confirm').exists()).toBe(false);
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
    expect(s.wrapper.emitted('done')).toBeUndefined();
    await click(s.find('sale-checkout-steps-close').element);
    expect(s.wrapper.emitted('done')).toEqual([[SALE]]);
    expect(s.wrapper.emitted('charged')).toHaveLength(1);
  });

  it('in Spanish', async () => {
    adding.value = { amount: 50, label: 'Propina', issue: '' };
    const s = await setup({ locale: 'es' });
    expect(s.text('sale-checkout-added')).toBe('+ 0,50 € de propina');
  });
});

describe('CheckoutPanel: a step of another app while splitting the payment (SALE-F39)', () => {
  /** The step adds `amount` now, as after a tap on the row. */
  const tip = async (amount: number) => {
    adding.value = { amount, label: 'Tip', issue: '' };
    await flush();
  };
  /** Whether `testid` is painted: neither it nor a box around it is set aside with `display: none`. */
  const shown = (s: Awaited<ReturnType<typeof setup>>, testid: string): boolean => {
    for (let el: HTMLElement | null = s.find(testid).element as HTMLElement; el; el = el.parentElement) if (el.style.display === 'none') return false;
    return true;
  };
  const hidden = (s: Awaited<ReturnType<typeof setup>>) => !shown(s, 'tip-row');
  /** The sheet with the step, the payment split; once charged, the server answers with `sale`. */
  async function splitting(sale = SALE) {
    const s = await setup();
    s.replies({ '/api/sale/sales': [Response.json(sale)] });
    await click(s.find('sale-checkout-split').element);
    return s;
  }
  /** A leg taken by `method`, with `keys` typed first. */
  async function leg(s: Awaited<ReturnType<typeof setup>>, method: string, ...keys: string[]) {
    await click(s.find(`sale-checkout-method-${method}`).element);
    if (keys.length) await s.type(...keys);
    await click(s.find('sale-checkout-add-leg').element);
  }

  it('stays over the keypad for the leg being taken: its part of the sale, its share of the discounts and which payment it is', async () => {
    const s = await setup({ preview: preview({ discount_amount: 300 }) });
    await click(s.find('sale-checkout-split').element);
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.find('tip-row').text()).toBe('4250/300/m-card/0/1/false/me');
    await s.type('2', '0');
    expect(s.find('tip-row').text()).toBe('2000/141/m-card/0/1/false/me');
    await click(s.find('sale-checkout-add-leg').element);
    expect(s.find('tip-row').text()).toBe('2250/159/m-card/0/2/false/me');
  });

  it('each leg takes what the step adds then and says it; «Remaining» counts only the sale, and the amount and «Charge» add them all up', async () => {
    const s = await splitting();
    await leg(s, 'm-card', '2', '0');
    expect(s.text('sale-checkout-remaining')).toBe('Remaining €22.50');
    expect(s.find('sale-checkout-leg').text()).toContain('+ €0.50 tip');
    await tip(100);
    await leg(s, 'm-cash');
    expect(s.text('sale-checkout-remaining')).toBe('Remaining €0.00');
    expect(s.text('sale-checkout-total')).toBe('€42.50');
    expect(s.text('sale-checkout-added')).toBe('+ €1.50 tip');
    expect(s.label()).toBe('Charge €44.00');
    await click(s.confirm());
    expect(s.body().payments).toEqual([
      { method_id: 'm-card', amount: 2000, extra: 50, extra_label: 'Tip' },
      { method_id: 'm-cash', amount: 2250, tendered: 2350, extra: 100, extra_label: 'Tip' },
    ]);
  });

  it('a leg with nothing added carries nothing, and the others theirs', async () => {
    await tip(0);
    const s = await splitting();
    await leg(s, 'm-card', '2', '0');
    expect(s.find('sale-checkout-leg').text()).not.toContain('tip');
    await tip(100);
    await leg(s, 'm-card');
    await click(s.confirm());
    expect(s.body().payments).toEqual([
      { method_id: 'm-card', amount: 2000 },
      { method_id: 'm-card', amount: 2250, extra: 100, extra_label: 'Tip' },
    ]);
  });

  it('in cash, the leg’s tip comes out of what was handed over and «Remaining» says what is still to pay (hub#4061)', async () => {
    const s = await splitting();
    await leg(s, 'm-cash', '2', '0');
    expect(s.find('sale-checkout-leg').text()).toContain('€19.50');
    expect(s.find('sale-checkout-leg').text()).toContain('+ €0.50 tip');
    expect(s.text('sale-checkout-remaining')).toBe('Remaining €23.00');
    await tip(0);
    await leg(s, 'm-card');
    expect(s.label()).toBe('Charge €43.00');
    await click(s.confirm());
    expect(s.body().payments).toEqual([
      { method_id: 'm-cash', amount: 1950, tendered: 2000, extra: 50, extra_label: 'Tip' },
      { method_id: 'm-card', amount: 2300 },
    ]);
  });

  it('in cash with nothing typed, «Tendered» shows all that is left with the leg’s tip', async () => {
    const s = await splitting();
    expect(s.text('sale-checkout-tendered')).toContain('€43.00');
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.text('sale-checkout-tendered')).toContain('€42.50');
  });

  it('cash handed over beyond what is left that does not cover the leg’s tip says so over the keypad, and the leg is not taken', async () => {
    await tip(300);
    const s = await setup();
    await click(s.find('sale-checkout-split').element);
    await s.type('4', '3');
    expect(s.text('sale-checkout-block-reason')).toBe('The amount tendered does not cover the total + €3.00 tip');
    await click(s.find('sale-checkout-add-leg').element);
    expect(s.find('sale-checkout-leg').exists()).toBe(false);
    await s.type('clear', '5', '0');
    expect(s.text('sale-checkout-change')).toBe('Change €4.50');
    await click(s.find('sale-checkout-add-leg').element);
    expect(s.find('sale-checkout-leg').text()).toContain('Change €4.50');
  });

  it('once every leg is taken the row hides, and once charged it records what it added to each payment', async () => {
    const sale = { ...SALE, payments: [{ position: 2, method_id: 'm-cash' }, { position: 1, method_id: 'm-card' }] } as typeof SALE;
    const s = await splitting(sale);
    await leg(s, 'm-card', '2', '0');
    await tip(100);
    await leg(s, 'm-cash');
    expect(hidden(s)).toBe(true);
    await click(s.confirm());
    await flush();
    expect(record).toHaveBeenCalledWith(sale, s.body().idempotency_key, [
      { position: 1, method_id: 'm-card', amount: 50 },
      { position: 2, method_id: 'm-cash', amount: 100 },
    ]);
    expect(s.wrapper.emitted('charged')).toEqual([[sale, []]]);
  });

  it('a split charge whose step cannot record says so with «Retry», though the row stays hidden', async () => {
    record.mockRejectedValue(new Error('The sale is charged, but the tip has not been saved.'));
    const s = await splitting();
    await leg(s, 'm-card');
    await click(s.confirm());
    await flush();
    expect(shown(s, 'sale-checkout-steps-failed')).toBe(true);
    expect(shown(s, 'sale-checkout-steps-retry')).toBe(true);
    expect(hidden(s)).toBe(true);
  });
});
