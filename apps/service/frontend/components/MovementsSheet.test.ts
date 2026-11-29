// SERVICE-F19 «Ver los movimientos de un bono»: the sheet «Voucher movements» of a package follows
// `service.movement.list` live, the most recent first: each session Delivered (with its service, or «No
// service on the line»), each Courtesy and Correction (with what moved, who and why), the date, the
// customer, the professional who did a session and the sale by its number.
import { StatusPill } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import type { MovementOut } from '../operations/movements';
import { mountService, page, settle } from '../__tests__/mount-service';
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
  note: '',
  actor: 'ana',
  uses_delta: -1,
  days_delta: 0,
  reason: '',
  ...over,
});
const ROWS = [
  movement('m3', { kind: 'corrected', uses_delta: -1, service_id: null, service_name: null, actor: 'boss', reason: 'typo' }),
  movement('m2', { kind: 'adjusted', uses_delta: 2, days_delta: 30, service_id: null, service_name: null, actor: 'boss', reason: 'closed' }),
  movement('m1', { sale_id: 'sale-9', sale_number: '20261123-0003' }),
  movement('m0', { service_id: null, service_name: null, customer_name: null, customer_id: 'cust-2' }),
];

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountService(MovementsSheet, { props: { open: true, pkg: PACKAGE }, locale });
  await settle();
  await m.live();
  const text = (id: string) => m.inDoc(`service-movements-row-${id}`)?.textContent ?? '';
  /** What a row reads on screen: the template's line breaks between its pieces collapse to one space. */
  const line = (id: string) => text(id).replace(/\s+/g, ' ');
  return { ...m, text, line, show: (data: unknown) => m.result(OP, data) };
}

describe('MovementsSheet', () => {
  it('follows the movements of the package, 20 first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ package_id: 'p1', limit: 20, offset: 0 }]);
    expect(s.inDoc('service-movements-title')?.textContent).toContain('Voucher movements — Bono 5 cortes');
  });

  it('paints each session and each adjustment with its label, what moved, who and why', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const labels = s.wrapper.findAllComponents(StatusPill).map((p) => p.props('label'));
    expect(labels).toEqual(['Correction', 'Courtesy', 'Delivered', 'Delivered']);
    expect(s.text('m3')).toContain('−1 session · +0 days');
    expect(s.text('m3')).toContain('Corrected by boss');
    expect(s.text('m3')).toContain('typo');
    expect(s.text('m2')).toContain('+2 sessions · +30 days');
    expect(s.text('m2')).toContain('Given by boss');
    expect(s.text('m1')).toContain('Cut');
    expect(s.text('m1')).toContain('Customer: Lucía Pérez');
    expect(s.text('m1')).toContain('Sale: 20261123-0003');
    expect(s.text('m1')).not.toContain('sale-9');
    expect(s.text('m1')).toContain('Oct 10, 2026');
    expect(s.text('m0')).toContain('No service on the line');
    expect(s.text('m0')).toContain('Customer: cust-2');
  });

  // SERVICE-F19, SERVICE-F21 (hub#1236): a session spent saying who did it names her beside its customer; one said by
  // nobody, and a courtesy, name nobody.
  // hub#1147: a courtesy and a correction say one session or day in the singular and several in the plural.
  it.each([
    { locale: 'en' as const, uses: 1, days: 1, given: '+1 session · +1 day', corrected: '−1 session · +1 day' },
    { locale: 'en' as const, uses: 2, days: 30, given: '+2 sessions · +30 days', corrected: '−2 sessions · +30 days' },
    { locale: 'es' as const, uses: 1, days: 1, given: '+1 sesión · +1 día', corrected: '−1 sesión · +1 día' },
    { locale: 'es' as const, uses: 2, days: 30, given: '+2 sesiones · +30 días', corrected: '−2 sesiones · +30 días' },
  ])('$uses and $days ($locale): «$given», «$corrected»', async ({ locale, uses, days, given, corrected }) => {
    const s = await setup(locale);
    const moved = { service_id: null, service_name: null, actor: 'boss', reason: 'x', days_delta: days };
    await s.show(page([movement('m2', { ...moved, kind: 'adjusted', uses_delta: uses }), movement('m1', { ...moved, kind: 'corrected', uses_delta: -uses })]));
    expect([s.line('m2').includes(given), s.line('m1').includes(corrected)]).toEqual([true, true]);
  });

  it('says the professional who did a session, beside its customer', async () => {
    const s = await setup();
    await s.show(
      page([
        movement('m2', { member_id: 'mem-1', member_name: 'Ana López', sale_id: 'sale-9', sale_number: '20261123-0003' }),
        movement('m1'),
        movement('m0', { kind: 'adjusted', uses_delta: 1, service_id: null, service_name: null, actor: 'boss', reason: 'gift' }),
      ]),
    );
    expect(s.line('m2')).toContain('Customer: Lucía Pérez · Professional: Ana López · Sale: 20261123-0003');
    expect([s.text('m1'), s.text('m0')].map((text) => text.includes('Professional'))).toEqual([false, false]);
  });

  // A sale the reader cannot read (Sales off, or not theirs to see) comes without its number: its id says nothing to
  // a person, so the row says no sale.
  it('names a sale only by its number', async () => {
    const s = await setup();
    await s.show(page([movement('m1', { sale_id: 'sale-9' })]));
    expect([s.text('m1').includes('Sale'), s.text('m1').includes('sale-9')]).toEqual([false, false]);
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
    const labels = s.wrapper.findAllComponents(StatusPill).map((p) => p.props('label'));
    expect(labels).toEqual(['Given back', 'Expired', 'Released', 'Held']);
    expect(s.text('r4')).toContain('Cut');
    expect(s.text('r4')).toContain('Sale: 20261123-0002');
    expect(s.text('r4')).toContain('Given back by boss — did not come');
    expect(s.text('r2')).toContain('Released by ana');
    expect(s.text('r3')).not.toContain('by');
    expect(s.text('r1')).toContain('Cut');
  });

  it('says the steps of a session in Spanish (WORKBOOK «Pantallas»)', async () => {
    const s = await setup('es');
    await s.show(page([movement('r1', { kind: 'held' }), movement('r2', { kind: 'released' }), movement('r3', { kind: 'expired' }), movement('r4', { kind: 'returned' })]));
    const labels = s.wrapper.findAllComponents(StatusPill).map((p) => p.props('label'));
    expect(labels).toEqual(['Reservada', 'Liberada', 'Caducada', 'Devuelta']);
  });

  it('says when the voucher was never used', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.inDoc('service-movements-empty')?.textContent).toContain('This voucher has not been used yet.');
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(page(ROWS));
    expect(s.wrapper.findAllComponents(StatusPill).map((p) => p.props('label'))).toEqual([
      'Corrección',
      'Cortesía',
      'Entregada',
      'Entregada',
    ]);
    await s.result(OP, page([movement('m9', { member_id: 'mem-1', member_name: 'Ana López', sale_id: 'sale-9', sale_number: '20261123-0003' })]), {}, 2);
    expect(s.line('m9')).toContain('Cliente: Lucía Pérez · Profesional: Ana López · Venta: 20261123-0003');
  });
});
