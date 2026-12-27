// The steps the apps on add to the charge (SALE-F39), mounted between the amount and the tenders by their app and
// their component's name, without Sales knowing them: what they add is added up for the payment being taken, each one's
// part kept by its key, and once the sale is charged each records what it added to each payment; one that cannot is said
// with «Retry» and «Close». Each stays hidden until it has what
// it shows, and the steps say they are ready once all have: the sheet paints its tenders with them, so neither moves.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';

import { appComponent, type ComponentLoader } from '../../../../../base/frontend/lib/app-components';
import { click, errorFrame, flush, MANAGER, type MountOptions, mountSale } from '../../__tests__/mount-sale';
import type { Added } from '../../lib/checkout/steps';
import type { SaleOut } from '../../operations/sales';
import CheckoutSteps from './CheckoutSteps.vue';
import { fakeStep, type Recorder } from './__tests__/fake-step';

// The real loader, spied on: each test says which component a step's name brings.
vi.mock('../../../../../base/frontend/lib/app-components', { spy: true });

const OP = 'sale.checkout.steps';
const CARD = { id: 'm-card', display_name: 'Card', type: 'card' as const, requires_change: false };
const SALE = {
  id: 's1',
  number: '20261125-0001',
  payments: [
    { position: 1, method_id: 'm-card' },
    { position: 2, method_id: 'm-cash' },
  ],
} as SaleOut;
/** What the steps added to each payment of SALE, in the order they were sent. */
const CHARGED: Added[] = [
  { amount: 80, label: 'Tip, Round', issue: '', parts: { 'tip.tip': 50, 'round.round': 30 } },
  { amount: 20, label: 'Tip', issue: '', parts: { 'tip.tip': 20 } },
];
const TIP = { key: 'tip.tip', app: 'tip', component: 'TipStep' };
const ROUND = { key: 'round.round', app: 'round', component: 'RoundStep' };

const recordTip = vi.fn<Recorder>(() => Promise.resolve());
const recordRound = vi.fn<Recorder>(() => Promise.resolve());
/** Whether the round step has what it shows yet (the tip step has it at once). */
const roundReady = shallowRef(true);
const LOADERS: Record<string, ComponentLoader> = {
  TipStep: () => Promise.resolve({ default: fakeStep('step-Tip', { adds: () => ({ amount: 50, label: 'Tip', issue: '' }), record: recordTip }) }),
  RoundStep: () =>
    Promise.resolve({
      default: fakeStep('step-Round', { adds: () => ({ amount: 30, label: 'Round', issue: '' }), record: recordRound, ready: () => roundReady.value }),
    }),
  Broken: () => Promise.reject(new Error('the chunk did not arrive')),
  // After a deploy the open page asks for the old file of the step, which the server no longer has (a 404).
  Gone: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: http://localhost/static/spa/assets/TipStep-Bx1kQ2.js')),
};
/** The steps whose code never arrives: none of them is painted. */
const NEVER_PAINTED = ['Broken', 'Gone'];

afterEach(() => {
  vi.mocked(appComponent).mockReset();
  recordTip.mockReset().mockResolvedValue(undefined);
  recordRound.mockReset().mockResolvedValue(undefined);
  roundReady.value = true;
});

async function setup(steps: (typeof TIP)[] | null = [TIP], props: Record<string, unknown> = {}, options: Omit<MountOptions, 'props'> = {}) {
  vi.mocked(appComponent).mockImplementation((_app, name) => LOADERS[name]);
  const m = await mountSale(CheckoutSteps, { ...options, props: { total: 900, discount: 100, method: CARD, tendered: 0, payment: 1, locked: false, ...props } });
  await m.live();
  if (steps) await m.result(OP, { steps });
  await vi.waitFor(() => expect(m.wrapper.findAll('[data-testid^="step-"]').length).toBe(steps?.filter((s) => !NEVER_PAINTED.includes(s.component)).length ?? 0));
  const added = () => m.wrapper.emitted<[Added]>('update:added')?.at(-1)?.[0];
  const charged = async () => {
    (m.wrapper.vm as unknown as { afterCharge: (sale: SaleOut, key: string, charged: Added[]) => void }).afterCharge(SALE, 'sale-key', CHARGED);
    await flush();
  };
  return { ...m, added, charged };
}

describe('CheckoutSteps: the steps of the apps on', () => {
  it('mounts each by its app and its name, with the payment being taken, its discounts, what cash was handed over for it, which payment it is and whether it is charged', async () => {
    const s = await setup([TIP]);
    expect(appComponent).toHaveBeenCalledWith('tip', 'TipStep');
    expect(s.find('step-Tip').text()).toBe('900/100/m-card/0/1/false/me');
    await s.wrapper.setProps({ total: 400, discount: 44, tendered: 500, payment: 2 });
    expect(s.find('step-Tip').text()).toBe('400/44/m-card/500/2/false/me');
  });

  it('and who serves the check, whose the tip is', async () => {
    const s = await setup([TIP], { staffId: 'm-bea' });
    expect(s.find('step-Tip').text()).toBe('900/100/m-card/0/1/false/m-bea');
  });

  it('adds up what they add, keeping each one’s part by its key', async () => {
    const s = await setup([TIP, ROUND]);
    expect(s.added()).toEqual({ amount: 80, label: 'Tip, Round', issue: '', parts: { 'tip.tip': 50, 'round.round': 30 } });
  });

  it('a step whose app is turned off with the sheet open goes, and what it added with it', async () => {
    const s = await setup([TIP, ROUND]);
    await s.result(OP, { steps: [ROUND] });
    expect(s.find('step-Tip').exists()).toBe(false);
    expect(s.added()).toEqual({ amount: 30, label: 'Round', issue: '', parts: { 'round.round': 30 } });
  });

  it('none while their list loads, and nothing added', async () => {
    const s = await setup(null);
    expect(s.find('sale-checkout-steps').exists()).toBe(false);
    expect(s.added()).toEqual({ amount: 0, label: '', issue: '', parts: {} });
  });

  it('a step whose code does not arrive is left out, logged and said with «Retry», and the others stay', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = await setup([{ key: 'x.broken', app: 'x', component: 'Broken' }, TIP]);
    expect(s.added()).toEqual({ amount: 50, label: 'Tip', issue: '', parts: { 'tip.tip': 50 } });
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining('the step x.broken of the charge could not load'), expect.any(Error)));
    const lost = s.find('sale-checkout-steps-lost');
    expect(lost.text()).toContain('Something an app adds to the charge could not load. Check the connection and try again.');
    expect(lost.find('[data-testid="sale-checkout-steps-lost-retry"]').text()).toBe('Retry');
  });

  it('a list that cannot be read says the server’s words with «Retry»', async () => {
    const s = await setup(null);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'sale.boom'));
    await flush();
    expect(s.find('sale-checkout-steps-error').text()).toContain('msg sale.boom');
    const streams = s.net.streams.length;
    await click(s.find('sale-checkout-steps-reload').element);
    await s.reopen();
    expect(s.net.streams.length).toBe(streams + 1);
  });
});

describe('CheckoutSteps: a list refused for a permission', () => {
  it.each([
    { when: 'before the list is read', steps: null },
    { when: 'over a list already read: the role changed with the window open', steps: [TIP] },
    { when: 'over a list read without steps', steps: [] },
  ])('says the refusal in the server’s words, with no «Retry» that could not help, $when', async ({ steps }) => {
    const s = await setup(steps);
    const refused = { code: 'permission_denied', message: "You don't have permission to “Take payments”." };
    s.net.lastStream().push(`event: error\ndata: ${JSON.stringify({ id: s.subId(OP), error: refused, dropped: true })}\n\n`);
    await flush();
    expect(s.find('sale-checkout-steps-error').text()).toContain(refused.message);
    expect(s.find('sale-checkout-steps-reload').exists()).toBe(false);
  });

  it('a window opened again asks for the list again, and the notice goes once the permission is back', async () => {
    vi.mocked(appComponent).mockImplementation((_app, name) => LOADERS[name]);
    const open = shallowRef(true);
    const props = { total: 900, discount: 100, method: CARD, tendered: 0, payment: 1, staffId: null, locked: false };
    const m = await mountSale(defineComponent(() => () => (open.value ? h(CheckoutSteps, props) : null)));
    await m.live();
    await m.result(OP, { steps: [TIP] });
    const refused = { code: 'permission_denied', message: "You don't have permission to “Take payments”." };
    m.net.lastStream().push(`event: error\ndata: ${JSON.stringify({ id: m.subId(OP), error: refused, dropped: true })}\n\n`);
    await flush();
    expect(m.find('sale-checkout-steps-error').exists()).toBe(true);

    open.value = false;
    await flush();
    open.value = true;
    await m.reopen();
    expect(m.net.changes.map((change) => change.add.map((sub) => sub.op))).toEqual([[OP]]);
    await m.result(OP, { steps: [TIP] });
    expect(m.find('sale-checkout-steps-error').exists()).toBe(false);
  });

  it('another failure over a list already read is not said: what was read stays', async () => {
    const s = await setup([TIP]);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'sale.boom'));
    await flush();
    expect(s.find('sale-checkout-steps-error').exists()).toBe(false);
    expect(s.find('step-Tip').exists()).toBe(true);
  });
});

describe('CheckoutSteps: ready, so that the sheet paints its tenders with them', () => {
  const ready = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.emitted('ready')?.length ?? 0;
  const hidden = (s: Awaited<ReturnType<typeof setup>>, testid: string) => (s.find(testid).element as HTMLElement).style.display === 'none';

  it('a step stays hidden until it has what it shows, and they are ready once every one has', async () => {
    roundReady.value = false;
    const s = await setup([TIP, ROUND]);
    expect(hidden(s, 'step-Round')).toBe(true);
    expect(hidden(s, 'step-Tip')).toBe(false);
    expect(ready(s)).toBe(0);
    roundReady.value = true;
    await flush();
    expect(hidden(s, 'step-Round')).toBe(false);
    expect(ready(s)).toBe(1);
  });

  it('with no step they are ready as soon as their list is read, and not before', async () => {
    const waiting = await setup(null);
    expect(ready(waiting)).toBe(0);
    const s = await setup([]);
    expect(ready(s)).toBe(1);
  });

  it('a list that cannot be read is ready too: its words take the place of the steps', async () => {
    const s = await setup(null);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'sale.boom'));
    await flush();
    expect(ready(s)).toBe(1);
  });

  it('a step whose code does not arrive does not hold the others', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = await setup([{ key: 'x.broken', app: 'x', component: 'Broken' }, TIP]);
    await vi.waitFor(() => expect(ready(s)).toBe(1));
  });
});

describe('CheckoutSteps: a step whose file is gone after a deploy', () => {
  const GONE = { key: 'tip.tip', app: 'tip', component: 'Gone' };
  /** A session whose menu names the step's app, as the server sends it in the person's language. */
  const WITH_TIPS = { ...MANAGER, menu: [...MANAGER.menu, { id: 'tip', label: 'Tips', items: [] }] };
  const answers = (status: number) => vi.fn(async (): Promise<Response> => ({ status }) as Response);
  const ready = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.emitted('ready')?.length ?? 0;

  function stubReload() {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, href: window.location.href, reload });
    return reload;
  }

  afterEach(() => vi.unstubAllGlobals());

  it('loads the page again once the server answers for it, and the tenders never paint without the step', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', answers(404));
    const reload = stubReload();
    const s = await setup([GONE, ROUND], {}, { session: WITH_TIPS });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(s.find('sale-checkout-steps-lost').exists()).toBe(false);
    expect(ready(s)).toBe(0);
  });

  it('without an answer from the server it says whose part did not load, with «Retry», which loads the page once the server answers', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetch = vi.fn(async (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetch);
    const reload = stubReload();
    const s = await setup([GONE, ROUND], {}, { session: WITH_TIPS });
    await vi.waitFor(() => expect(s.find('sale-checkout-steps-lost').exists()).toBe(true));
    expect(s.find('sale-checkout-steps-lost').text()).toContain('What Tips adds to the charge could not load. Check the connection and try again.');
    expect(s.find('step-Round').exists()).toBe(true);
    expect(s.added()).toEqual({ amount: 30, label: 'Round', issue: '', parts: { 'round.round': 30 } });
    await vi.waitFor(() => expect(ready(s)).toBe(1));
    expect(reload).not.toHaveBeenCalled();

    fetch.mockImplementation(answers(200));
    await click(s.find('sale-checkout-steps-lost-retry').element);
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
  });

  it('in Spanish too', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'))));
    stubReload();
    const s = await setup([GONE], {}, { session: { ...WITH_TIPS, menu: [{ id: 'tip', label: 'Propinas', items: [] }] }, locale: 'es' });
    await vi.waitFor(() => expect(s.find('sale-checkout-steps-lost').exists()).toBe(true));
    expect(s.find('sale-checkout-steps-lost').text()).toContain('No se ha podido cargar lo que Propinas añade al cobro. Comprueba la conexión e inténtalo de nuevo.');
    expect(s.find('sale-checkout-steps-lost-retry').text()).toBe('Reintentar');
  });
});

describe('CheckoutSteps: once the sale is charged', () => {
  it('each step records what it added to each payment, with the sale and the attempt key, and then it is done', async () => {
    const s = await setup([TIP, ROUND]);
    await s.charged();
    expect(recordTip).toHaveBeenCalledWith(SALE, 'sale-key', [
      { position: 1, method_id: 'm-card', amount: 50 },
      { position: 2, method_id: 'm-cash', amount: 20 },
    ]);
    expect(recordRound).toHaveBeenCalledWith(SALE, 'sale-key', [{ position: 1, method_id: 'm-card', amount: 30 }]);
    expect(s.wrapper.emitted('done')).toEqual([[]]);
  });

  it('with no step it is done at once', async () => {
    const s = await setup([]);
    await s.charged();
    expect(s.wrapper.emitted('done')).toEqual([[]]);
  });

  it('a step that cannot record says its words; «Retry» asks only that one again and it is done once it records', async () => {
    recordTip.mockRejectedValueOnce(new Error('The sale is charged, but the tip has not been saved.'));
    const s = await setup([TIP, ROUND]);
    await s.charged();
    expect(s.wrapper.emitted('done')).toBeUndefined();
    expect(s.find('sale-checkout-steps-failed').text()).toContain('The sale is charged, but the tip has not been saved.');
    await click(s.find('sale-checkout-steps-retry').element);
    expect([recordTip.mock.calls.length, recordRound.mock.calls.length]).toEqual([2, 1]);
    expect(s.find('sale-checkout-steps-failed').exists()).toBe(false);
    expect(s.wrapper.emitted('done')).toEqual([[]]);
  });

  it('«Close» leaves it as it is and is done: the sale is charged', async () => {
    recordTip.mockRejectedValue(new Error('The sale is charged, but the tip has not been saved.'));
    const s = await setup([TIP]);
    await s.charged();
    await click(s.find('sale-checkout-steps-close').element);
    expect(s.wrapper.emitted('done')).toEqual([[]]);
  });
});
