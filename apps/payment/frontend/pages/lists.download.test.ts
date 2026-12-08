// The payment lists hand their table the query they read with (BASE-F138): «Download» reads every payment or method
// with the search, the filters and the order the list has set, never the page on screen.
import { downloadList, listQueryOf, offeredListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { mountWithDownload } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountPayment } from '../__tests__/mount-payment';
import MethodsPage from './MethodsPage.vue';
import PaymentsPage from './PaymentsPage.vue';

describe('PaymentsPage: the query of the list', () => {
  it('offers to download the payments with the search, the filters and the order it has set, never its page', async () => {
    const s = await mountWithDownload(mountPayment, PaymentsPage, { path: '/payment/payments', op: 'payment.payment.list' });
    s.table().vm.$emit('filtersChange', { beneficiary_name: 'norte', amount_from: '12', status: 'approved' });
    s.table().vm.$emit('update:search', ' PAY-2026 ');
    await flush();

    expect(offeredListTools(s.wrapper)).toContain('download');
    const params = { beneficiary_name: 'norte', amount_min: 1200, status: 'approved', search: 'PAY-2026', sort: '-payment_date' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'payment.payment.list', params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'payment.payment.list', params, format: 'xlsx' });
    expect(request.columns.find((column) => column.key === 'status')?.options).toMatchObject({ approved: 'Approved', completed: 'Completed' });
  });
});

describe('MethodsPage: the query of the list', () => {
  it('offers to download the methods with the search, the filters and the order it has set, the type and state in words', async () => {
    const s = await mountWithDownload(mountPayment, MethodsPage, { path: '/payment/methods', op: 'payment.method.list' });
    s.table().vm.$emit('filtersChange', { method_type: 'cash', is_active: 'false' });
    s.table().vm.$emit('update:search', 'caja');
    await flush();

    expect(offeredListTools(s.wrapper)).toContain('download');
    const params = { method_type: 'cash', is_active: false, search: 'caja', sort: 'name' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'payment.method.list', params });
    const request = await downloadList(s.wrapper, 'csv');
    expect(request).toMatchObject({ operation: 'payment.method.list', params, format: 'csv' });
    const options = Object.fromEntries(request.columns.map((column) => [column.key, column.options]));
    expect(options.method_type).toMatchObject({ cash: 'Cash', transfer: 'Bank transfer' });
    expect(options.is_active).toEqual({ true: 'Active', false: 'Deactivated' });
  });
});
