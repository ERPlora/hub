// The filters of the Sales list (SALE-F28: status, payment, date, total) as the table's funnel holds them
// (by the list's parameter names, as typed) and as `sale.sale.list` takes them: the total in euros typed →
// cents; an amount that is not one, or a «to» day before its «from», never reaches the server
// (the table says so under it); a date range, when there is one, replaces the period. «Payment» searches
// the business's methods on the server, shown as the reader reads them, sent by their stored name.
import { describe, expect, it, vi } from 'vitest';

import { filterQuery, filtersInUse, hasDateRange, paymentMethodName, paymentMethodSearch, reversedDates, SALE_STATUSES } from './salesFilters';

describe('sales filters', () => {
  it('offer the three statuses of a sale', () => {
    expect(SALE_STATUSES).toEqual(['completed', 'voided', 'refunded']);
  });

  it('go to the server as it takes them: the total in cents', () => {
    expect(
      filterQuery({
        status: 'voided',
        payment_method_name: 'Cash',
        date_from: '2026-10-01',
        date_to: '2026-10-14',
        total_min: '12,5',
        total_max: '100',
      }),
    ).toEqual({
      status: 'voided',
      payment_method_name: 'Cash',
      date_from: '2026-10-01',
      date_to: '2026-10-14',
      total_min: 1250,
      total_max: 10000,
    });
    expect(filterQuery({})).toEqual({});
  });

  it('an amount that is not one, or a status that is not one, never goes', () => {
    expect(filterQuery({ total_min: 'abc', total_max: '-5', status: 'open' })).toEqual({});
    expect(filterQuery({ total_min: '12.50', total_max: ' ' })).toEqual({ total_min: 1250 });
  });

  it('«Total» is typed in the business’s currency, with its decimals: yen without them (flow business-currency)', () => {
    const yen = { currency: 'JPY', decimals: 0 };
    expect(filterQuery({ total_min: '1000', total_max: '2500' }, yen)).toEqual({ total_min: 1000, total_max: 2500 });
    expect(filterQuery({ total_min: '10,5' }, yen)).toEqual({});
    expect(filtersInUse({ total_min: '1000' }, yen)).toBe(1);
  });

  it('a «to» day before its «from» is said, sends neither and leaves the period ruling', () => {
    const reversed = { date_from: '2026-10-14', date_to: '2026-10-01', status: 'completed' };
    expect(reversedDates(reversed)).toBe(true);
    expect(filterQuery(reversed)).toEqual({ status: 'completed' });
    expect(hasDateRange(reversed)).toBe(false);
    expect(reversedDates({ date_from: '2026-10-14', date_to: '2026-10-14' })).toBe(false);
    expect(reversedDates({ date_to: '2026-10-01' })).toBe(false);
  });

  it('count the filters that really apply', () => {
    expect(filtersInUse({})).toBe(0);
    expect(filtersInUse({ status: 'completed', date_from: '2026-10-01', total_max: '50' })).toBe(3);
    expect(filtersInUse({ total_min: 'abc', date_from: '2026-10-14', date_to: '2026-10-01' })).toBe(0);
  });

  it('know when a date range replaces the period', () => {
    expect(hasDateRange({ status: 'completed' })).toBe(false);
    expect(hasDateRange({ date_to: '2026-10-14' })).toBe(true);
  });

  it('«Payment» searches the methods on the server: the reader’s name shown, the stored one sent', async () => {
    const call = vi.fn().mockResolvedValue({
      rows: [
        { name: 'Cash', display_name: 'Efectivo' },
        { name: 'Online payment', display_name: 'Pago online' },
      ],
      total: 2,
      limit: 20,
      offset: 0,
    });
    const load = paymentMethodSearch({ api: { call } } as never);
    expect(await load('efe')).toEqual([
      { value: 'Cash', label: 'Efectivo' },
      { value: 'Online payment', label: 'Pago online' },
    ]);
    expect(call).toHaveBeenLastCalledWith('sale.sale.payment_methods', { search: 'efe', limit: 20 });
    await load('');
    expect(call).toHaveBeenLastCalledWith('sale.sale.payment_methods', { limit: 20 });
  });

  it('names a method by what a sale keeps, never another whose name holds it; one the business no longer has, as its sales do', async () => {
    const call = vi.fn().mockResolvedValue({
      rows: [{ name: 'Gift Card', display_name: 'Gift Card' }, { name: 'Card', display_name: 'Tarjeta' }],
      total: 2, limit: 20, offset: 0,
    });
    const client = { api: { call } } as never;
    expect(await paymentMethodName(client, 'Card')).toBe('Tarjeta');
    expect(await paymentMethodName(client, 'Voucher 2024')).toBe('Voucher 2024');
  });

  it('a search that fails is the lookup’s error, never a box of free text', async () => {
    const load = paymentMethodSearch({ api: { call: vi.fn().mockRejectedValue(new Error('offline')) } } as never);
    await expect(load('efe')).rejects.toThrow('offline');
  });
});
