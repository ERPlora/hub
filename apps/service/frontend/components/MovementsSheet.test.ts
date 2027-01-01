// SERVICE-F19 «Ver los movimientos de un bono»: the sheet «Voucher movements — {package}» lists `service.movement.list`
// live in a server-side table, the most recent first: the Date, the Movement (Held, Delivered, Released, Expired, Given
// back, Courtesy, Correction), the Detail (a session's service, or what a courtesy or a correction moved), the
// Customer, Who and why, the Professional who did a session and the Sale by its number.
import { DataTable, EmptyState, StatusPill } from '@erplora/ui/components';
import { clearLayout, columnHeaders, layOutBox, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import type { MovementOut } from '../../../../frontend/generated/operation-types/service';
import { business, errorFrame, flush, type MountOptions, mountService, page, settle } from '../__tests__/mount-service';
import { PACKAGE } from '../__tests__/package';
import MovementsSheet from './MovementsSheet.vue';

const OP = 'service.movement.list';
const movement = (id: string, over: Partial<MovementOut> = {}): MovementOut => ({
  id,
  kind: 'consumed',
  at: '2026-10-10T10:00:00Z',
  grant_id: 'g1',
  customer_id: 'cust-1',
  customer_name: 'Lucía Pérez',
  service_id: 's1',
  service_name: 'Cut',
  member_id: null,
  member_name: null,
  sale_id: null,
  sale_number: null,
  appointment_id: null,
  at_till: true,
  note: '',
  actor: 'ana',
  by_platform: false,
  uses_delta: -1,
  days_delta: 0,
  reason: '',
  ...over,
});
const ROWS = [
  movement('m3', { kind: 'corrected', uses_delta: -1, service_id: null, service_name: null, actor: 'boss', reason: 'typo' }),
  movement('m2', { kind: 'adjusted', uses_delta: 2, days_delta: 30, service_id: null, service_name: null, actor: 'boss', reason: 'closed' }),
  movement('m1', { sale_id: 'sale-9', sale_number: '20261123-0003', member_id: 'mem-1', member_name: 'Ana López' }),
  movement('m0', { service_id: null, service_name: null, customer_name: null, customer_id: 'cust-2' }),
];
/** The box the sheet gives its table on a tablet or a desk: Ionic's 600 px sheet, its padding and the table's border. */
const SHEET_BOX_PX = 566;

async function setup(locale: 'en' | 'es' = 'en', more: MountOptions = {}) {
  const m = await mountService(MovementsSheet, { props: { open: true, pkg: PACKAGE }, locale, ...more });
  await settle();
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (id: string) => rowCells(m.wrapper, id);
  const kinds = () => m.wrapper.findAllComponents(StatusPill).map((pill) => pill.props('label'));
  return { ...m, table, prop, cells, kinds, show: (data: unknown) => m.result(OP, data) };
}

describe('MovementsSheet', () => {
  it('lists the movements of the package from the server, the most recent first, a page at a time', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ package_id: 'p1', limit: 50, offset: 0 }]);
    expect(s.inDoc('service-movements-title')?.textContent).toContain('Voucher movements — Bono 5 cortes');
    await s.show(page(ROWS, 80));
    expect([s.prop('serverSide'), s.prop('total')]).toEqual([true, 80]);
    expect(s.prop<Array<{ sortable?: boolean }>>('columns').some((c) => c.sortable)).toBe(false);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params(OP)).toEqual([{ package_id: 'p1', limit: 50, offset: 50 }]);
  });

  it('paints the Date, Movement, Detail, Customer, Who and why, Professional and Sale of each one', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Date',
      'Movement',
      'Detail',
      'Customer',
      'Who and why',
      'Professional',
      'Sale',
    ]);
    expect(s.kinds()).toEqual(['Correction', 'Courtesy', 'Delivered', 'Delivered']);
    expect(s.cells('m3')).toEqual(['Oct 10, 2026', 'Correction', '−1 session · +0 days', 'Lucía Pérez', 'Corrected by boss — typo', '', '']);
    expect(s.cells('m2').slice(2, 5)).toEqual(['+2 sessions · +30 days', 'Lucía Pérez', 'Given by boss — closed']);
    expect(s.cells('m1').slice(2)).toEqual(['Cut', 'Lucía Pérez', '', 'Ana López', '20261123-0003']);
    expect(s.cells('m0').slice(2, 4)).toEqual(['No service on the line', 'cust-2']);
  });

  it.each([
    ['Europe/Madrid', '25 dic 2026'],
    ['America/Los_Angeles', '24 dic 2026'],
  ])('dates a movement on the clock of a business in %s, whatever the device’s', async (timezone, said) => {
    const s = await setup('es', { business: business({ timezone }) });
    await s.show(page([movement('m1', { at: '2026-12-25T05:25:00Z' })]));
    expect(s.cells('m1')[0]).toBe(said);
  });

  it('on a phone, the date and the movement; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Movement']);
    expect(await openRow(s.wrapper, 'm1')).toMatchObject({ Detail: 'Cut', Customer: 'Lucía Pérez', Professional: 'Ana López', Sale: '20261123-0003' });
  });

  it('in the sheet of a tablet or a desk, what moved and whose it is too', async () => {
    layOutBox(SHEET_BOX_PX, 1280);
    onTestFinished(clearLayout);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Movement', 'Detail', 'Customer']);
  });

  // A courtesy and a correction say one session or day in the singular and several in the plural.
  it.each([
    { locale: 'en' as const, uses: 1, days: 1, given: '+1 session · +1 day', corrected: '−1 session · +1 day' },
    { locale: 'en' as const, uses: 2, days: 30, given: '+2 sessions · +30 days', corrected: '−2 sessions · +30 days' },
    { locale: 'es' as const, uses: 1, days: 1, given: '+1 sesión · +1 día', corrected: '−1 sesión · +1 día' },
    { locale: 'es' as const, uses: 2, days: 30, given: '+2 sesiones · +30 días', corrected: '−2 sesiones · +30 días' },
  ])('$uses and $days ($locale): «$given», «$corrected»', async ({ locale, uses, days, given, corrected }) => {
    const s = await setup(locale);
    const moved = { service_id: null, service_name: null, actor: 'boss', reason: 'x', days_delta: days };
    await s.show(page([movement('m2', { ...moved, kind: 'adjusted', uses_delta: uses }), movement('m1', { ...moved, kind: 'corrected', uses_delta: -uses })]));
    expect([s.cells('m2')[2], s.cells('m1')[2]]).toEqual([given, corrected]);
  });

  // A sale the reader cannot read (Sales off, or not theirs to see) comes without its number: its id says nothing to
  // a person, so the row says no sale.
  it('names a sale only by its number', async () => {
    const s = await setup();
    await s.show(page([movement('m1', { sale_id: 'sale-9' })]));
    expect(s.cells('m1')[6]).toBe('');
  });

  it('paints every step of a session of the till: held, released, expired and given back with who and why', async () => {
    const s = await setup();
    await s.show(
      page([
        movement('r4', { kind: 'returned', uses_delta: 0, sale_id: 'sale-7', sale_number: '20261123-0002', actor: 'boss', reason: 'did not come' }),
        movement('r3', { kind: 'expired', uses_delta: 0, actor: 'system' }),
        movement('r2', { kind: 'released', uses_delta: 0, actor: 'ana' }),
        movement('r1', { kind: 'held', uses_delta: -1 }),
      ]),
    );
    expect(s.kinds()).toEqual(['Given back', 'Expired', 'Released', 'Held']);
    expect([s.cells('r4')[2], s.cells('r4')[4], s.cells('r4')[6]]).toEqual(['Cut', 'Given back by boss — did not come', '20261123-0002']);
    expect(s.cells('r2')[4]).toBe('Released by ana');
    expect([s.cells('r3')[4], s.cells('r1')[4]]).toEqual(['', '']);
    expect(s.cells('r1')[2]).toBe('Cut');
  });

  // SERVICE-F21 (hub#5473): a session spent outside the till says who spent it and the note written, like a courtesy
  // says who gave it and why; one of the till says neither, its sale is its why.
  it.each([
    ['en', 'Spent by Bea Ruiz — done at the basin', 'Spent by Bea Ruiz'],
    ['es', 'Gastada por Bea Ruiz — done at the basin', 'Gastada por Bea Ruiz'],
  ] as const)('says who spent a session outside the till and the note written (%s)', async (locale, noted, unnoted) => {
    const s = await setup(locale);
    const byHand = { at_till: false, actor: 'Bea Ruiz', member_id: 'mem-2', member_name: 'Bea Ruiz' };
    await s.show(page([movement('h2', { ...byHand, note: 'done at the basin' }), movement('h1', byHand), movement('t1')]));
    expect([s.cells('h2')[4], s.cells('h1')[4], s.cells('t1')[4]]).toEqual([noted, unnoted, '']);
  });

  // A refund or a void may give a session back without saying why: the row says who, with no dash left hanging.
  it('says only who gave a session back when no reason came with it', async () => {
    const s = await setup();
    await s.show(page([movement('r1', { kind: 'returned', uses_delta: 0, actor: 'boss', reason: '' })]));
    expect(s.cells('r1')[4]).toBe('Given back by boss');
  });

  it.each([
    ['en', 'Released by the platform', 'Given back by the platform — late'],
    ['es', 'Liberada por la plataforma', 'Devuelta por la plataforma — late'],
  ] as const)('says the platform took the step no person took, never its mark (%s)', async (locale, released, returned) => {
    const s = await setup(locale);
    const step = { uses_delta: 0, actor: 'system', by_platform: true };
    await s.show(page([movement('r2', { ...step, kind: 'released' }), movement('r1', { ...step, kind: 'returned', reason: 'late' })]));
    expect([s.cells('r2')[4], s.cells('r1')[4]]).toEqual([released, returned]);
  });

  it('says the steps of a session in Spanish (WORKBOOK «Pantallas»)', async () => {
    const s = await setup('es');
    await s.show(page([movement('r1', { kind: 'held' }), movement('r2', { kind: 'released' }), movement('r3', { kind: 'expired' }), movement('r4', { kind: 'returned' })]));
    expect(s.kinds()).toEqual(['Reservada', 'Liberada', 'Caducada', 'Devuelta']);
  });

  it('says when the voucher was never used', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('This voucher has not been used yet.');
  });

  it('says the movements could not be loaded, and why', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    const box = s.wrapper.find('.data-table__error');
    expect(box.text().startsWith('Could not load the movements')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(page(ROWS));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Fecha',
      'Movimiento',
      'Detalle',
      'Cliente',
      'Quién y por qué',
      'Profesional',
      'Venta',
    ]);
    expect(s.kinds()).toEqual(['Corrección', 'Cortesía', 'Entregada', 'Entregada']);
    expect(s.cells('m2')[4]).toBe('Regalado por boss — closed');
  });
});
