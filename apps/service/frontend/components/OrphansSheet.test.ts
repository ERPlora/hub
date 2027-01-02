// SERVICE-F30 «Rescatar los bonos sin cliente»: the sheet lists `service.grant.list_orphans` live in a server-side
// table, the most recent first: the Voucher, what is Left («1 session left», «3 sessions left», «No session limit» or
// «Fully used», and «Expired» if it is), the Amount, when the Customer was deleted and the Customer reference — no
// name, email or phone.
import { DataTable, EmptyState, StatusPill } from '@erplora/ui/components';
import { clearLayout, columnHeaders, layOutBox, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { Component } from 'vue';

import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import type { OrphanOut } from '../../../../frontend/generated/operation-types/service';
import { business, errorFrame, flush, JAPANESE, mountService, page, settle } from '../__tests__/mount-service';
import OrphansSheet from './OrphansSheet.vue';

const OP = 'service.grant.list_orphans';
const orphan = (id: string, over: Partial<OrphanOut> = {}): OrphanOut => ({
  id,
  package_id: 'p1',
  package_name: 'Bono 5 cortes',
  customer_id: 'cust-1',
  customer_deleted_at: '2026-10-09T10:00:00Z',
  granted_at: '2026-10-01T10:00:00Z',
  amount: 9000,
  remaining: 3,
  is_expired: false,
  ...over,
});
const ROWS = [orphan('o1'), orphan('o2', { remaining: null, customer_id: 'cust-2' }), orphan('o3', { remaining: 0, is_expired: true })];
/** The box the sheet gives its table on a tablet or a desk: Ionic's 600 px sheet, its padding and the table's border. */
const SHEET_BOX_PX = 566;

async function setup(locale: 'en' | 'es' = 'en', answer: BusinessOut | null = business()) {
  const m = await mountService(OrphansSheet, { props: { open: true }, locale, business: answer });
  await settle();
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (id: string) => rowCells(m.wrapper, id);
  return { ...m, table, prop, cells, show: (data: unknown) => m.result(OP, data) };
}

describe('OrphansSheet', () => {
  it('lists the vouchers whose card was deleted from the server, a page at a time', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ limit: 50, offset: 0 }]);
    expect(s.inDoc('service-orphans-title')?.textContent).toContain('Vouchers with no customer');
    await s.show(page(ROWS, 80));
    expect([s.prop('serverSide'), s.prop('total')]).toEqual([true, 80]);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params(OP)).toEqual([{ limit: 50, offset: 50 }]);
  });

  it('paints the Voucher, what is Left, the Amount, when the Customer was deleted and the reference', async () => {
    const s = await setup();
    await s.show(page(ROWS, 30));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Voucher', 'Left', 'Amount', 'Customer deleted', 'Customer reference']);
    expect(s.cells('o1')).toEqual(['Bono 5 cortes', '3 sessions left', '€90.00', 'Oct 9, 2026', 'cust-1']);
    expect(s.cells('o2')[1]).toBe('No session limit');
    expect(s.wrapper.findAllComponents(StatusPill).map((pill) => pill.props('label'))).toEqual([
      '3 sessions left',
      'No session limit',
      'Fully used',
      'Expired',
    ]);
  });

  it('on a phone, the voucher and what is left; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper).slice(0, 2)).toEqual(['Voucher', 'Left']);
    expect(await openRow(s.wrapper, 'o1')).toMatchObject({ 'Customer reference': 'cust-1' });
  });

  it('in the sheet of a tablet or a desk, the amount and when the card went too; the long reference waits whole under the row', async () => {
    layOutBox(SHEET_BOX_PX, 1280);
    onTestFinished(clearLayout);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Voucher', 'Left', 'Amount', 'Customer deleted']);
    expect(await openRow(s.wrapper, 'o1')).toEqual({ 'Customer reference': 'cust-1' });
  });

  // flow service-business-currency: the amount paid is the business's currency (the yen without decimals).
  it('paints the amount paid in yen for a business in Japan', async () => {
    const s = await setup('en', business(JAPANESE));
    await s.show(page(ROWS, 30));
    expect(s.cells('o1')[2]).toBe('¥9,000');
  });

  it('says when no voucher lost its customer', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No voucher has lost its customer.');
  });

  it('says the vouchers could not be loaded, and why', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    const box = s.wrapper.find('.data-table__error');
    expect(box.text().startsWith('The vouchers with no customer could not be loaded.')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(page(ROWS));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Bono', 'Quedan', 'Importe', 'Cliente borrado', 'Referencia del cliente']);
    expect(s.cells('o1')[1]).toBe('Quedan 3 sesiones');
    expect(s.cells('o3')[1]).toContain('Agotado');
  });

  // One session left is said in the singular and several in the plural, never «session(s)».
  it.each([
    { locale: 'en' as const, remaining: 1, said: '1 session left' },
    { locale: 'en' as const, remaining: 2, said: '2 sessions left' },
    { locale: 'es' as const, remaining: 1, said: 'Queda 1 sesión' },
    { locale: 'es' as const, remaining: 2, said: 'Quedan 2 sesiones' },
  ])('with $remaining left ($locale): «$said»', async ({ locale, remaining, said }) => {
    const s = await setup(locale);
    await s.show(page([orphan('o1', { remaining })]));
    expect(s.cells('o1')[1]).toBe(said);
  });
});
