import { toastError, toastInfo } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { flush } from '../../__tests__/mount-sale';
import { CHECK, freshEachTest, setup } from '../../__tests__/till';
import { deferred, line, order, product } from '../../components/pos/__tests__/fixtures';
import type { OrderOut } from '../../../../../frontend/generated/operation-types/sale';
import { CURRENT_CHECK_KEY } from './useCurrentCheck';

freshEachTest();

describe('useTill: the check', () => {
  it('resumes another check: the device remembers it and the live result brings it', async () => {
    const s = await setup();
    s.till().resume('o9');
    expect(s.till().orderId.value).toBe('o9');
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o9');
    s.till().follow(order({ id: 'o9', version: 4 }));
    expect(s.till().order.value?.id).toBe('o9');
  });
});

describe('useTill: following the check live', () => {
  async function withCheck(locale: 'en' | 'es' = 'en') {
    const s = await setup({ locale });
    s.reply(CHECK);
    await s.till().addProduct(product({ id: 'p1' }), null);
    return s;
  }

  it('takes a newer version and never goes back to an older one', async () => {
    const s = await withCheck();
    const newer: OrderOut = order({ id: 'o1', version: 3, lines: [line({ quantity: '3.000', line_total: 450 })] });
    s.till().follow(newer);
    s.till().follow(order({ id: 'o1', version: 2 }));
    expect(s.till().order.value).toEqual(newer);
  });

  it('ignores another check’s result', async () => {
    const s = await withCheck();
    s.till().follow(order({ id: 'o7', version: 9 }));
    expect(s.till().order.value?.id).toBe('o1');
  });

  // It may have been closed on this very device, from Tables or by the assistant.
  it.each([
    ['en', 'That check is already closed: the screen starts a new one.'],
    ['es', 'Esa cuenta ya está cerrada: la pantalla empieza una nueva.'],
  ] as const)('a check closed elsewhere lets the screen go and says so, never where it was closed (%s)', async (locale, said) => {
    const s = await withCheck(locale);
    s.till().follow(order({ id: 'o1', version: 5, status: 'completed' }));
    expect(s.till().orderId.value).toBeNull();
    expect(toastError).toHaveBeenCalledWith(said);
  });

  it('a closed check arriving while this screen voids it is left to that write: no «already closed»', async () => {
    const s = await withCheck();
    const answer = deferred();
    s.net.onApi(() => answer.promise);
    const voiding = s.till().voidCheck();
    await flush();
    s.till().follow(order({ id: 'o1', version: 5, status: 'voided' }));
    expect(toastError).not.toHaveBeenCalled();
    answer.resolve(Response.json(order({ id: 'o1', version: 5, status: 'voided' })));
    expect(await voiding).toEqual({ ok: true });
    expect(s.till().orderId.value).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a check joined with another one (Tables «Merge», here or on another device) is not «already closed»: the till follows the one that stays (hub#459)', async () => {
    const s = await withCheck();
    s.till().follow(order({ id: 'o1', version: 5, status: 'voided', merged_into_id: 'o2', lines: [] }));
    expect(toastError).not.toHaveBeenCalled();
    expect(toastInfo).toHaveBeenCalledWith('That check was joined with another one: the screen shows the joined check.');
    expect(s.till().orderId.value).toBe('o2');
    expect(s.till().order.value).toBeNull();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o2');
    expect(s.joined).toEqual(['o2']);
    s.till().follow(order({ id: 'o2', version: 7 }));
    expect(s.till().order.value?.id).toBe('o2');
  });

  it('a check joined while this screen writes to it: the write answers first, then the till follows the one that stays', async () => {
    const s = await withCheck();
    const answer = deferred();
    s.net.onApi(() => answer.promise);
    const renaming = s.till().rename('Terrace');
    await flush();
    s.till().follow(order({ id: 'o1', version: 5, status: 'voided', merged_into_id: 'o2', lines: [] }));
    expect(s.till().orderId.value).toBe('o1');
    answer.resolve(Response.json(order({ id: 'o1', version: 4, label: 'Terrace' })));
    await renaming;
    await flush();
    expect(s.till().orderId.value).toBe('o2');
    expect(s.till().order.value).toBeNull();
    expect(s.joined).toEqual(['o2']);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a check closed on another device while this screen writes to it: once the write answers, the screen lets it go and says so', async () => {
    const s = await withCheck();
    const answer = deferred();
    s.net.onApi(() => answer.promise);
    const renaming = s.till().rename('Terrace');
    await flush();
    s.till().follow(order({ id: 'o1', version: 5, status: 'completed', lines: [] }));
    expect(s.till().orderId.value).toBe('o1');
    answer.resolve(Response.json(order({ id: 'o1', version: 4, label: 'Terrace' })));
    await renaming;
    await flush();
    expect(s.till().orderId.value).toBeNull();
    expect(toastError).toHaveBeenCalledWith('That check is already closed: the screen starts a new one.');
  });

  it('a check that no longer exists lets the screen go too', async () => {
    const s = await withCheck();
    s.till().gone();
    expect(s.till().orderId.value).toBeNull();
  });
});

describe('useTill: the check on screen, once it is read', () => {
  /** What `read()` gave, once it gives it (`undefined` until then). */
  async function reading(s: Awaited<ReturnType<typeof setup>>) {
    const got: { check?: OrderOut | null } = {};
    void s.till().read().then((check) => (got.check = check));
    await flush();
    return got;
  }

  it('with no check on screen, nothing: the hub is not asked', async () => {
    const s = await setup();
    expect((await reading(s)).check).toBeNull();
    expect(s.sent()).toEqual([]);
  });

  it('a check already on screen is read again from the hub: what it says now, not what this screen last heard', async () => {
    const s = await setup();
    s.reply(CHECK);
    await s.till().addProduct(product({ id: 'p1' }), null);
    const now = order({ id: 'o1', version: 3, lines: [line({ id: 'l1' }), line({ id: 'l2' })] });
    s.reply(now);
    expect((await reading(s)).check).toEqual(now);
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/sale/orders/detail', query: { order_id: 'o1' } });
  });

  // A till kept behind another page follows nothing: the assistant may have charged its check meanwhile (hub#5715).
  it('a check on screen charged meanwhile, unheard, is let go and said: nothing is on screen', async () => {
    const s = await setup();
    s.reply(CHECK);
    await s.till().addProduct(product({ id: 'p1' }), null);
    s.reply(order({ id: 'o1', version: 2, status: 'completed' }));
    expect((await reading(s)).check).toBeNull();
    expect(s.till().orderId.value).toBeNull();
    expect(toastError).toHaveBeenCalledWith('That check is already closed: the screen starts a new one.');
  });

  it('a check on screen the hub cannot find is let go; without an answer, what this screen knows', async () => {
    const s = await setup();
    s.reply(CHECK);
    await s.till().addProduct(product({ id: 'p1' }), null);
    s.net.onApi(() => Response.json({ error: { code: 'sale.order_not_found', message: 'No such check.' } }, { status: 404 }));
    expect((await reading(s)).check).toBeNull();
    expect(s.till().orderId.value).toBeNull();
    const offline = await setup();
    offline.reply(CHECK);
    await offline.till().addProduct(product({ id: 'p1' }), null);
    offline.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    expect((await reading(offline)).check).toEqual(CHECK);
  });

  it('a check the device remembers is known before its lines (the till mounted afresh): it waits for its live result', async () => {
    localStorage.setItem(CURRENT_CHECK_KEY, 'o5');
    const s = await setup();
    const got = await reading(s);
    expect(got).toEqual({});
    const remembered = order({ id: 'o5', version: 2, lines: [line({ id: 'l5' })] });
    s.till().follow(remembered);
    await flush();
    expect(got.check).toEqual(remembered);
  });

  it('says it is reading while the check it knows has not come, and stops once it comes; a new check never reads (hub#4941)', async () => {
    localStorage.setItem(CURRENT_CHECK_KEY, 'o5');
    const s = await setup();
    expect(s.till().reading.value).toBe(true);
    s.till().follow(order({ id: 'o5', version: 2, lines: [line({ id: 'l5' })] }));
    expect(s.till().reading.value).toBe(false);
    s.till().resume('o9');
    expect(s.till().reading.value).toBe(true);
    localStorage.removeItem(CURRENT_CHECK_KEY);
    const fresh = await setup();
    expect(fresh.till().reading.value).toBe(false);
    fresh.reply(CHECK);
    await fresh.till().addProduct(product({ id: 'p1' }), null);
    expect(fresh.till().reading.value).toBe(false);
  });

  it('a remembered check closed on another device before it was read leaves the screen empty: nothing is on it', async () => {
    localStorage.setItem(CURRENT_CHECK_KEY, 'o5');
    const s = await setup();
    const got = await reading(s);
    s.till().follow(order({ id: 'o5', version: 2, status: 'completed' }));
    await flush();
    expect(got.check).toBeNull();
  });
});
