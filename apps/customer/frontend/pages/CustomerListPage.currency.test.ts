// Customers → Customers in the business's currency: «Spent» shown and filtered in it.
import { afterEach, describe, expect, it } from 'vitest';

import { LIST, PAGE, row, setup } from '../__tests__/customer-list';
import { business, flush, JAPANESE, POLISH } from '../__tests__/mount-customer';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('CustomerListPage: the business\'s currency (customer-business-currency)', () => {
  const BUSINESS = 'base.business.get';
  const plain = (text: string) => text.replace(/\s/g, ' ');
  const spent = (s: Awaited<ReturnType<typeof setup>>) =>
    s.wrapper.findAll('[data-testid="customer-list-spent"]').map((c) => plain(c.text()));

  it('a business in Poland sees «Spent» in złoty, never in euros', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(s.call, BUSINESS, business(POLISH));
    await s.show(PAGE);
    expect(spent(s)).toEqual(['45,50 zł', '45,50 zł']);
    expect(s.wrapper.text()).not.toContain('€');
  });

  it('a business in Spain still sees euros', async () => {
    const s = await setup();
    await s.result(s.call, BUSINESS, business());
    await s.show(PAGE);
    expect(spent(s)).toEqual(['€45.50', '€45.50']);
  });

  it('an amount of four figures groups its thousands, in both languages', async () => {
    const big = { ...PAGE, rows: [row('c1', 'Ana García', { total_spent: 123456 })], total: 1 };
    const es = await setup({ locale: 'es' });
    await es.result(es.call, BUSINESS, business());
    await es.show(big);
    expect(spent(es)).toEqual(['1.234,56 €']);

    const en = await setup();
    await en.result(en.call, BUSINESS, business());
    await en.show(big);
    expect(spent(en)).toEqual(['€1,234.56']);
  });

  it('until the business answers, «Spent» is a dash, never euros', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(spent(s)).toEqual(['—', '—']);
  });

  it('«Spent» is typed in the business\'s currency: złoty with its symbol, yen without decimals', async () => {
    const s = await setup();
    await s.result(s.call, BUSINESS, business(POLISH));
    await s.show(PAGE);
    await s.filter({ spent_from: '12,50 zł', spent_to: 'PLN 100' });
    expect(s.params(LIST)).toEqual([{ spent_min: 1250, spent_max: 10000, sort: 'name', descending: false, limit: 50, offset: 0 }]);

    const yen = await setup();
    await yen.result(yen.call, BUSINESS, business(JAPANESE));
    await yen.show(PAGE);
    await yen.filter({ spent_from: '1250', spent_to: '12,5' });
    expect(yen.params(LIST)).toEqual([{ spent_min: 1250, sort: 'name', descending: false, limit: 50, offset: 0 }]);
    expect(yen.prop('filterErrors')).toEqual({ spent_to: 'This is not an amount. Type a figure, for example 12.' });
    expect(spent(yen)).toEqual(['¥4,550', '¥4,550']);
  });

  it('an amount typed before the business answers is read again in its currency when it does, from the first page', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 200 });
    await s.filter({ spent_from: '1250' });
    expect(s.params(LIST)).toEqual([{ spent_min: 125000, sort: 'name', descending: false, limit: 50, offset: 0 }]);
    await s.showOnNewStream({ ...PAGE, total: 200 });
    s.table().vm.$emit('pageChange', 2);
    await flush();
    expect(s.params(LIST)).toEqual([{ spent_min: 125000, sort: 'name', descending: false, limit: 50, offset: 100 }]);
    await s.clock.advance(150);
    await s.result(s.net.lastStream(), BUSINESS, business(JAPANESE));
    await s.showOnNewStream(PAGE);
    expect(s.params(LIST)).toEqual([{ spent_min: 1250, sort: 'name', descending: false, limit: 50, offset: 0 }]);
  });
});
