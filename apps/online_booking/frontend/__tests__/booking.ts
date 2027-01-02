// A booking of the inbox, as `online_booking.booking.list` answers it.
import type { BookingRow } from '../../../../frontend/generated/operation-types/online_booking';

export const booking = (id: string, over: Partial<BookingRow> = {}): BookingRow => ({
  id,
  number: 'APT-20300305-0001',
  customer_id: 'c1',
  customer_name: 'Lucía Pérez',
  customer_phone: '+34600111222',
  customer_email: 'lucia@example.com',
  staff_id: 's1',
  staff_name: 'Ana López',
  services: [{ service_id: 'v1', name: 'Haircut', price: 2000, duration_minutes: 30 }],
  service_names: 'Haircut',
  start: '2030-03-05T10:00:00+01:00',
  date: '2030-03-05',
  time: '10:00:00',
  end: '2030-03-05T10:30:00+01:00',
  duration_minutes: 30,
  status: 'pending',
  total: 2000,
  notes: '',
  booked_at: '2030-03-04T08:00:00+01:00',
  via_page: true,
  sale_id: null,
  order_id: null,
  ...over,
});
