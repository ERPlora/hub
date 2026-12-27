// The online payments hand their table the query they read with: «Download» reads every payment with the search, the
// status and the order the list has set, never the page on screen, and writes the receipt with the screen's words.
import { downloadList, listQueryOf, offeredListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { mountWithDownload } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountRedsys } from '../__tests__/mount-redsys';
import PaymentsPage from './PaymentsPage.vue';

describe('PaymentsPage: the query of the list', () => {
  it('offers to download the payments with the search, the status and the order it has set, never its page', async () => {
    const s = await mountWithDownload(mountRedsys, PaymentsPage, { path: '/redsys/payments', op: 'redsys.payment.list' });
    s.table().vm.$emit('update:search', 'table 4');
    s.table().vm.$emit('update:filters', { status: 'paid' });
    await flush();

    expect(offeredListTools(s.wrapper)).toContain('download');
    const params = { search: 'table 4', status: 'paid', sort: 'created_at', dir: 'desc' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'redsys.payment.list', params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'redsys.payment.list', params, format: 'xlsx' });
    const options = Object.fromEntries(request.columns.map((column) => [column.key, column.options]));
    expect(options.status).toMatchObject({ paid: 'Paid', unconfirmed: 'Unconfirmed' });
    expect(options.receipt).toEqual({ pending: 'To print', printed: 'Printed' });
    // «Refunded 4,00 €» under the amount: the file says it in a column of its own, beside the amount.
    const keys = request.columns.map((column) => column.key);
    expect(keys.slice(keys.indexOf('amount'), keys.indexOf('amount') + 2)).toEqual(['amount', 'refunded']);
    expect(request.columns.find((column) => column.key === 'refunded')?.label).toBe('Refunded');
  });
});
