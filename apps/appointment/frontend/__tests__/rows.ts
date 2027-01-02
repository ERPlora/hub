// An appointment as the agenda lists it, for the tests: a confirmed cut of Lucía Pérez with Ana López on Monday
// 19 October 2026 at 10:00, with whatever a test changes.
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';

export function appointmentRow(over: Partial<AppointmentRow> = {}): AppointmentRow {
  return {
    id: 'a1',
    number: 'APT-20261019-0001',
    customer_id: 'c1',
    customer_name: 'Lucía Pérez',
    staff_id: 's1',
    staff_name: 'Ana López',
    start: '2026-10-19T10:00:00+02:00',
    end: '2026-10-19T10:30:00+02:00',
    duration_minutes: 30,
    status: 'confirmed',
    status_label: 'Confirmed',
    source: 'counter',
    services: [],
    service_names: 'Haircut',
    total: 2000,
    booked_by_customer: false,
    sale_id: null,
    order_id: null,
    recurring_id: null,
    recurring_state: null,
    occurrence_date: null,
    ...over,
  };
}
