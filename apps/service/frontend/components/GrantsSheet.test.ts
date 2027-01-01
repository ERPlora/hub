// SERVICE-F16 «Ver quién ha comprado un bono»: the sheet «Sold vouchers — {package}» lists `service.grant.list` live in
// a server-side table, the most recent first: Customer (their reference when the card is gone), Status, Sessions,
// Sold, Amount, Expiry, Sale and Changes. Spend a session (SERVICE-F21), Adjust (SERVICE-F18) and Void (SERVICE-F17)
// are the row's actions where they apply and for whoever may; they open their dialogs.
import { DataTable, EmptyState, StatusPill } from '@erplora/ui/components';
import { clearLayout, columnHeaders, layOutBox, offeredRowActions, openRow, pressRowAction, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { Component } from 'vue';

import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import { business, EMPLOYEE, errorFrame, flush, MANAGER, mountService, OWNER, page, POLISH, settle } from '../__tests__/mount-service';
import { grant } from '../__tests__/grant';
import { PACKAGE } from '../__tests__/package';
import GrantAdjustModal from './GrantAdjustModal.vue';
import GrantRedeemModal from './GrantRedeemModal.vue';
import GrantVoidModal from './GrantVoidModal.vue';
import GrantsSheet from './GrantsSheet.vue';

const OP = 'service.grant.list';
const ROWS = [
  grant({ uses_added: 2, days_added: 30, sale_id: 'sale-9', sale_number: '20261124-0001' }),
  grant({ id: 'g2', customer_name: null, customer_id: 'cust-2', max_uses: null, remaining: null, expires_at: null, used: 0, can_void: true, can_adjust: false }),
  grant({ id: 'g3', status: 'voided', voided_at: '2026-10-05T10:00:00Z', voided_by: 'boss', void_reason: 'wrong customer', can_adjust: false, uses_removed: 1 }),
];

/** The box the sheet gives its table on a tablet or a desk: Ionic's 600 px sheet, its padding and the table's border. */
const SHEET_BOX_PX = 566;

async function setup(session = MANAGER, locale: 'en' | 'es' = 'en', answer: BusinessOut | null = business()) {
  const m = await mountService(GrantsSheet, { props: { open: true, pkg: PACKAGE }, session, locale, business: answer });
  await settle();
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (id: string) => rowCells(m.wrapper, id);
  return { ...m, table, prop, cells, show: (data: unknown) => m.result(OP, data) };
}

describe('GrantsSheet', () => {
  it('lists the sales of the package from the server, the most recent first, a page at a time', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ package_id: 'p1', sort: '-granted_at', limit: 50, offset: 0 }]);
    expect(s.inDoc('service-grants-title')?.textContent).toContain('Sold vouchers — Bono 5 cortes');
    expect(s.prop('loading')).toBe(true);
    await s.show(page(ROWS, 120));
    expect([s.prop('serverSide'), s.prop('total'), s.prop('loading')]).toEqual([true, 120, false]);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params(OP)).toEqual([{ package_id: 'p1', sort: '-granted_at', limit: 50, offset: 50 }]);
  });

  it('paints Customer, Status, Sessions, Sold, Amount, Expiry, Sale and Changes', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Customer',
      'Status',
      'Sessions',
      'Sold',
      'Amount',
      'Expiry',
      'Sale',
      'Changes',
    ]);
    expect(s.cells('g1')).toEqual(['Lucía Pérez', 'Active', '2 used · 3 left', 'Oct 1, 2026', '€90.00', 'Mar 30, 2027', '20261124-0001', 'Given afterwards: +2 sessions, +30 days']);
    expect(s.cells('g2')).toEqual(['Customer reference: cust-2', 'Active', '0 used · no limit', 'Oct 1, 2026', '€90.00', 'Never expires', '', '']);
    expect(s.cells('g3')[1]).toBe('Voided');
    expect(s.cells('g3')[7]).toBe('Corrected afterwards: −1 session Voided by boss on Oct 5, 2026 — wrong customer');
  });

  it('says the platform voided the voucher no person voided, never its mark', async () => {
    const s = await setup();
    await s.show(page([grant({ id: 'g4', status: 'voided', voided_at: '2026-10-05T10:00:00Z', voided_by: 'system', voided_by_platform: true, void_reason: 'unpaid' })]));
    expect(s.cells('g4')[7]).toContain('Voided by the platform on Oct 5, 2026 — unpaid');
  });

  it('says an expired voucher is expired beside its status', async () => {
    const s = await setup();
    await s.show(page([grant({ is_expired: true, expires_at: '2026-10-30T10:00:00Z' })]));
    expect(s.wrapper.findAllComponents(StatusPill).map((pill) => pill.props('label'))).toEqual(['Active', 'Expired']);
  });

  it('sorts on the server by the day sold and by the amount, from the first page', async () => {
    const s = await setup();
    await s.show(page(ROWS, 120));
    const sortable = s.prop<Array<{ key: string; sortable?: boolean }>>('columns').filter((c) => c.sortable).map((c) => c.key);
    expect(sortable).toEqual(['granted_at', 'amount']);
    s.table().vm.$emit('pageChange', 1);
    s.table().vm.$emit('sortChange', { sort: 'amount', dir: 'desc' });
    await flush();
    expect(s.params(OP)).toEqual([{ package_id: 'p1', sort: '-amount', limit: 50, offset: 0 }]);
  });

  it('on a phone, the customer and the status; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Customer', 'Status']);
    expect(await openRow(s.wrapper, 'g1')).toMatchObject({ Sessions: '2 used · 3 left', Sold: 'Oct 1, 2026', Amount: '€90.00', Sale: '20261124-0001' });
  });

  it('in the sheet of a tablet or a desk, the sessions and the day sold too', async () => {
    layOutBox(SHEET_BOX_PX, 1280);
    onTestFinished(clearLayout);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Customer', 'Status', 'Sessions', 'Sold']);
  });

  it('offers Spend a session, Adjust and Void where they apply, and opens their dialogs', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(['g1', 'g2', 'g3'].map((id) => offeredRowActions(s.wrapper, id))).toEqual([['redeem', 'adjust'], ['redeem', 'void'], []]);
    await pressRowAction(s.wrapper, 'g2', 'void');
    await flush();
    const voiding = s.wrapper.findComponent(GrantVoidModal);
    expect([voiding.props('open'), voiding.props('grant')]).toEqual([true, ROWS[1]]);
    await pressRowAction(s.wrapper, 'g1', 'adjust');
    await flush();
    const adjusting = s.wrapper.findComponent(GrantAdjustModal);
    expect([adjusting.props('open'), adjusting.props('grant')]).toEqual([true, ROWS[0]]);
    await pressRowAction(s.wrapper, 'g2', 'redeem');
    await flush();
    const redeeming = s.wrapper.findComponent(GrantRedeemModal);
    expect([redeeming.props('open'), redeeming.props('grant'), redeeming.props('pkg')]).toEqual([true, ROWS[1], PACKAGE]);
  });

  it('names each action with its icon only, for the customer of the row', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const actions = s.prop<Array<{ id: string; label: string; icon?: string; showLabel?: boolean }>>('actions');
    expect(actions.map((a) => [a.id, a.label, Boolean(a.icon), a.showLabel ?? false])).toEqual([
      ['redeem', 'Spend a session', true, false],
      ['adjust', 'Adjust', true, false],
      ['void', 'Void', true, false],
    ]);
    expect(s.find('service-grants-row-g1-redeem').attributes('aria-label')).toBe('Spend a session: Lucía Pérez');
  });

  // The market's pattern: a voucher that has expired or has no sessions left offers nothing to spend; its row already
  // says why, and Adjust gives it sessions or days back.
  it('offers no Spend a session on a voucher that has expired or has no sessions left; an unlimited one keeps it', async () => {
    const s = await setup();
    await s.show(
      page([
        grant({ id: 'spent', used: 5, remaining: 0 }),
        grant({ id: 'late', is_expired: true, expires_at: '2026-10-30T10:00:00Z' }),
        grant({ id: 'open', max_uses: null, remaining: null }),
      ]),
    );
    expect(['spent', 'late', 'open'].map((id) => offeredRowActions(s.wrapper, id).includes('redeem'))).toEqual([false, false, true]);
    expect(offeredRowActions(s.wrapper, 'spent')).toContain('adjust');
  });

  it('an employee spends sessions but neither adjusts nor voids; who may not spend them is offered nothing to spend', async () => {
    const employee = await setup(EMPLOYEE);
    await employee.show(page(ROWS));
    expect(employee.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['redeem']);
    employee.wrapper.unmount();
    const reader = await setup({ ...OWNER, permissions: OWNER.permissions.filter((p) => p !== 'service.redeem_package') });
    await reader.show(page(ROWS));
    expect(reader.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['adjust', 'void']);
  });

  // flow service-business-currency: what was paid is the business's currency, never a euro fixed in the app.
  it('paints the amount paid in złoty for a business in Poland', async () => {
    const s = await setup(MANAGER, 'en', business(POLISH));
    await s.show(page(ROWS));
    expect(s.cells('g1')[4].replace(/\s/g, ' ')).toBe('zł 90.00');
  });

  // A sale the reader cannot read (Sales off, or not theirs to see) comes without its number: its id says nothing to
  // a person, so the row says no sale.
  it('names the sale that charged a voucher only by its number', async () => {
    const s = await setup();
    await s.show(page([grant({ sale_id: 'sale-9', sale_number: null })]));
    expect(s.cells('g1')[6]).toBe('');
  });

  it.each([
    { locale: 'en' as const, uses: 1, days: 1, changes: 'Given afterwards: +1 session, +1 day Corrected afterwards: −1 session' },
    { locale: 'en' as const, uses: 2, days: 30, changes: 'Given afterwards: +2 sessions, +30 days Corrected afterwards: −2 sessions' },
    { locale: 'es' as const, uses: 1, days: 1, changes: 'Regalado después: +1 sesión, +1 día Corregido después: −1 sesión' },
    { locale: 'es' as const, uses: 2, days: 30, changes: 'Regalado después: +2 sesiones, +30 días Corregido después: −2 sesiones' },
  ])('$uses and $days afterwards ($locale): «$changes»', async ({ locale, uses, days, changes }) => {
    const s = await setup(MANAGER, locale);
    await s.show(page([grant({ uses_added: uses, days_added: days, uses_removed: uses })]));
    expect(s.cells('g1')[7]).toBe(changes);
  });

  it.each([
    { locale: 'es' as const, used: 1, remaining: 1, says: '1 usada · queda 1' },
    { locale: 'es' as const, used: 1, remaining: 4, says: '1 usada · quedan 4' },
    { locale: 'es' as const, used: 2, remaining: null, says: '2 usadas · sin límite' },
    { locale: 'en' as const, used: 1, remaining: 4, says: '1 used · 4 left' },
  ])('says the sessions used and left in the singular or the plural ($locale): «$says»', async ({ locale, used, remaining, says }) => {
    const s = await setup(MANAGER, locale);
    await s.show(page([grant({ used, remaining, max_uses: remaining === null ? null : used + remaining })]));
    expect(s.cells('g1')[2]).toBe(says);
  });

  it('says when nobody bought it', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Nobody has bought this voucher yet.');
  });

  it('says the sold vouchers could not be loaded, and why', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    const box = s.wrapper.find('.data-table__error');
    expect(box.text().startsWith('Could not load the sold vouchers')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup(MANAGER, 'es');
    await s.show(page(ROWS));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Cliente',
      'Estado',
      'Sesiones',
      'Vendido',
      'Importe',
      'Caducidad',
      'Venta',
      'Cambios',
    ]);
    expect(s.cells('g1').slice(0, 3)).toEqual(['Lucía Pérez', 'Activo', '2 usadas · quedan 3']);
    expect(s.inDoc('service-grants-title')?.textContent).toContain('Bonos vendidos — Bono 5 cortes');
    expect(s.find('service-grants-row-g1-redeem').attributes('aria-label')).toBe('Gastar una sesión: Lucía Pérez');
  });
});
