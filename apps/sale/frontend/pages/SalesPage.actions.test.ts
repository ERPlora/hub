// Sales & POS → Sales, the row actions (SALE-F29–F31): a row opens its document; «Document» and «Reprint» for
// everyone, «Void» and «Refund» too, only where they apply (whoever may not, with a manager's approval: the windows
// ask it).
import { offeredRowActions } from '@erplora/ui/testing/data-table';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { saleRow as row } from '../__tests__/sale-row';
import { EMPLOYEE, flush } from '../__tests__/mount-sale';
import { RECEIPTS_HERE, withPrinting } from '../__tests__/main-till';
import { fixedClockEachTest, PAGE, ROWS, setup } from '../__tests__/sales-page';
import DocumentModal from '../components/document/DocumentModal.vue';
import ReprintJob from '../components/document/ReprintJob.vue';
import RefundModal from '../components/sales/RefundModal.vue';
import VoidSaleModal from '../components/sales/VoidSaleModal.vue';
import type { SaleRow } from '../../../../frontend/generated/operation-types/sale';

fixedClockEachTest();

/** «Void» on the first sale opens its window for that sale, and «Refund» on the partly refunded one its refund window. */
async function voidAndRefundOpenTheirWindows(s: Awaited<ReturnType<typeof setup>>) {
  await s.action('s1', 'void');
  expect(s.wrapper.findComponent(VoidSaleModal).props()).toMatchObject({ open: true, sale: ROWS[0] });
  await s.action('s4', 'refund');
  expect(s.wrapper.findComponent(RefundModal).props()).toMatchObject({ open: true, sale: ROWS[3] });
}

describe('SalesPage: the row actions (SALE-F29–F31)', () => {
  it('a manager gets Document and Reprint everywhere, Void and Refund only where they apply', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ id: string; label: string; icon: string; color?: string }>>('actions').map((a) => [a.id, a.label, a.icon, a.color ?? null])).toEqual([
      ['document', 'Document', 'receipt-outline', null],
      ['reprint', 'Reprint', 'copy-outline', null],
      ['issue', 'Issue now', 'sync-outline', 'warning'],
      ['void', 'Void', 'ban-outline', 'danger'],
      ['refund', 'Refund', 'lucide:rotate-ccw', 'warning'],
    ]);
    const has = (id: string, action: string) => offeredRowActions(s.wrapper, id).includes(action);
    // A completed ticket without refunds: everything.
    expect(['document', 'reprint', 'void', 'refund'].map((a) => has('s1', a))).toEqual([true, true, true, true]);
    // Voided, or refunded in full: only the paper.
    expect(['void', 'refund'].map((a) => has('s2', a))).toEqual([false, false]);
    expect(['void', 'refund'].map((a) => has('s3', a))).toEqual([false, false]);
    // Partly refunded: refund what is left, no void.
    expect(['void', 'refund'].map((a) => has('s4', a))).toEqual([false, true]);
    // A full invoice is corrected with a credit note, never voided; it can be refunded.
    expect(['void', 'refund'].map((a) => has('s5', a))).toEqual([false, true]);
  });

  it('a sale paid whole with a voucher (0,00 €) can still be refunded while a session has not come back (SALE-F32)', async () => {
    const s = await setup();
    await s.show({
      ...PAGE,
      rows: [
        row('s6', { total: 0, refundable_total: 0, sessions_to_return: 1 }),
        row('s7', { total: 0, refundable_total: 0, sessions_to_return: 0 }),
        row('s8', { refunded_total: 1250, refundable_total: 0, sessions_to_return: 1, has_refunds: true }),
      ],
      total: 3,
    });
    const has = (id: string, action: string) => offeredRowActions(s.wrapper, id).includes(action);
    expect(['void', 'refund'].map((a) => has('s6', a))).toEqual([true, true]);
    expect(has('s7', 'refund')).toBe(false);
    expect(['void', 'refund'].map((a) => has('s8', a))).toEqual([false, true]);
  });

  it('a sale with a refund of no money (a voucher’s session came back) is refunded, never voided', async () => {
    // The server refuses voiding a sale with refunds (sale.sale_already_refunded), whatever the money.
    const s = await setup();
    await s.show({
      ...PAGE,
      rows: [row('s9', { refunded_total: 0, refundable_total: 1250, sessions_to_return: 1, has_refunds: true })],
      total: 1,
    });
    const has = (action: string) => offeredRowActions(s.wrapper, 's9').includes(action);
    expect([has('void'), has('refund')]).toEqual([false, true]);
  });

  it('an employee gets Document, Reprint, «Issue now» (she charges), and Void and Refund, which a manager approves', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(PAGE);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['document', 'reprint', 'issue', 'void', 'refund']);
    await voidAndRefundOpenTheirWindows(s);
  });

  it('a row, or «Document», opens its document (a duplicate when printed)', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.wrapper.findComponent(DocumentModal).props()).toMatchObject({ open: false });
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    expect(s.wrapper.findComponent(DocumentModal).props()).toMatchObject({ open: true, saleId: 's1', duplicate: true });
    s.wrapper.findComponent(DocumentModal).vm.$emit('update:open', false);
    await flush();
    await s.action('s4', 'document');
    expect(s.wrapper.findComponent(DocumentModal).props()).toMatchObject({ open: true, saleId: 's4' });
  });

  it('«Reprint» prints the sale’s duplicate out of sight, with the row busy until it is done', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.action('s1', 'reprint');
    expect(s.wrapper.findComponent(ReprintJob).props('saleId')).toBe('s1');
    const busy = s.prop<Array<{ id: string; loading?: (r: SaleRow) => boolean }>>('actions').find((a) => a.id === 'reprint')!;
    expect([busy.loading?.(ROWS[0]), busy.loading?.(ROWS[1])]).toEqual([true, false]);
    s.wrapper.findComponent(ReprintJob).vm.$emit('done');
    await flush();
    expect(s.wrapper.findComponent(ReprintJob).exists()).toBe(false);
  });

  it('on a device Printing leaves the bill and the receipt off, no row offers «Reprint» (PRINTING-F26)', async () => {
    const s = await setup({ session: withPrinting() });
    await s.show(PAGE);
    expect(offeredRowActions(s.wrapper, 's1')).toContain('reprint');
    await s.result(RECEIPTS_HERE, { allowed: false });
    expect(offeredRowActions(s.wrapper, 's1')).not.toContain('reprint');
    expect(offeredRowActions(s.wrapper, 's1')).toContain('document');
  });

  it('a sale whose fiscal documents wait says «Document pending» under its status, and only it offers «Issue now»', async () => {
    const s = await setup({ locale: 'es' });
    await s.show({ ...PAGE, rows: [row('s1'), row('s6', { invoice_status: 'pending', documents_pending: true })], total: 2 });
    expect(s.wrapper.findAll('[data-testid="sales-documents-pending"]').map((pill) => pill.text())).toEqual(['Documento pendiente']);
    expect(s.cells(1).join(' | ')).toContain('Documento pendiente');
    expect([offeredRowActions(s.wrapper, 's1').includes('issue'), offeredRowActions(s.wrapper, 's6').includes('issue')]).toEqual([false, true]);
  });

  it('«Issue now» asks the server for the sale’s waiting documents and says how it went', async () => {
    const s = await setup();
    await s.show({ ...PAGE, rows: [row('s6', { documents_pending: true }), row('s7', { documents_pending: true })], total: 2 });
    s.answer(200, {});
    await s.action('s6', 'issue');
    expect(s.sent().filter((c) => c.method === 'POST')).toEqual([
      { method: 'POST', path: '/api/sale/sales/issue_documents', query: {}, body: { sale_id: 's6' } },
    ]);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Fiscal documents issued.');
    s.net.onApi(() => Response.json({ error: { code: 'invoice.issuer_missing', message: 'Set up the issuer first.' } }, { status: 409 }));
    await s.action('s7', 'issue');
    expect(toastError).toHaveBeenCalledExactlyOnceWith('Set up the issuer first.');
  });

  it('«Void» opens «Void sale <number>» for that sale; «Refund» its refund window', async () => {
    const s = await setup();
    await s.show(PAGE);
    await voidAndRefundOpenTheirWindows(s);
  });
});
