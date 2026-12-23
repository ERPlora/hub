// Fixtures of «Choose table»'s tests: a waiter who sees the tables and their zones, the tables and zones Tables
// answers, the check's table check, and the sheet mounted open over a check.
import type { SessionMe } from '@erplora/ui/shell';

import { MANAGER } from '../../../__tests__/mount-sale';
import TablePicker from '../TablePicker.vue';
import { mountOpenSheet } from './open-sheet';

export const LIST = 'table.table.list';
export const FLOOR = 'table.floor.status';
export const ZONES = 'table.zone.list';

/** Tables is on and the person sees the tables and their zones, seats and changes the table checks. */
export const WAITER: SessionMe = {
  ...MANAGER,
  permissions: [
    ...MANAGER.permissions,
    'table.view_zone',
    'table.view_table',
    'table.add_session',
    'table.view_session',
    'table.change_session',
  ],
  apps: [{ label: 'table', state: 'on' }],
};

export const HOLD = {
  label: 'Marta',
  erased: false,
  held_from: '2026-10-15T21:00:00+02:00',
  held_until: '2026-10-15T23:00:00+02:00',
  party_size: 4,
  reserving: true,
};

/** Two reservations painting a table Reserved right now, earliest first (Tables' `reservations` of a table row). */
export const RESERVATIONS = [
  { reservation_id: 'r1', label: 'Ana', erased: false, held_from: '2026-10-15T19:00:00+02:00', party_size: 2 },
  { reservation_id: 'r2', label: 'Bea', erased: false, held_from: '2026-10-15T21:00:00+02:00', party_size: 4 },
];

export const table = (over: Record<string, unknown> = {}) => ({
  id: 't1',
  number: '4',
  name: '',
  capacity: 4,
  shape: 'square',
  status: 'available',
  blocked: false,
  is_active: true,
  zone_id: 'z1',
  zone_name: 'Terrace',
  in_service: true,
  position_x: 0,
  position_y: 0,
  width: 80,
  height: 80,
  guests: null,
  since: null,
  waiter_name: '',
  checks: [],
  hold: null,
  reservations: [],
  ...over,
});

export const zone = (over: Record<string, unknown> = {}) => ({
  id: 'z1',
  name: 'Terrace',
  description: '',
  color: 'primary',
  sort_order: 0,
  is_active: true,
  table_count: 1,
  available_count: 1,
  ...over,
});

export const tableCheck = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  table_id: 't1',
  table_number: '4',
  zone_id: 'z1',
  zone_name: 'Terrace',
  order_id: 'o1',
  guests_count: 4,
  status: 'open',
  waiter_id: 'u1',
  waiter_name: 'Ana',
  opened_at: '2026-10-15T12:00:00+02:00',
  closed_at: null,
  notes: '',
  split_from_id: null,
  transferred_from_id: null,
  merged_into_id: null,
  paid_total: null,
  customer_id: null,
  customer_name: null,
  ...over,
});

export const page = <T>(rows: T[]) => ({ rows, total: rows.length, limit: 100, offset: 0 });
export const FLOOR_SET = { usable_tables: 6, zones: 2 };

export async function setup(props: Record<string, unknown> = {}, options: { locale?: 'en' | 'es'; session?: SessionMe } = {}) {
  const m = await mountOpenSheet(TablePicker, () => ({ orderId: 'o1', seat: null, parked: null, ...props }), {
    locale: options.locale,
    session: options.session ?? WAITER,
  });
  /** The floor is set up, its zones are `zones` (one, the tables' own, unless told) and the tables are these. */
  async function tables(rows: unknown[], zones: unknown[] = [zone()]) {
    await m.result(FLOOR, FLOOR_SET);
    await m.result(ZONES, page(zones));
    await m.result(LIST, page(rows));
  }
  return { ...m, tables, picker: () => m.wrapper.findComponent(TablePicker) };
}
