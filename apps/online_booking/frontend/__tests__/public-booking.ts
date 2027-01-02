// The booking a customer has just made on the public page and what her personal link says of it, as the server answers them.
import type { BookedOut, PublicBookingOut } from '../../../../frontend/generated/operation-types/online_booking';

export const BOOKED: BookedOut = {
  number: 'APT-20300304-0001',
  status: 'confirmed',
  start: '2030-03-05T10:00:00+01:00',
  end: '2030-03-05T10:30:00+01:00',
  timezone: 'Europe/Madrid',
  services: [{ name: 'Haircut', price: 2000, pricing_type: 'fixed' }],
  service_names: 'Haircut',
  staff_name: 'Ana López',
  message: 'Your booking is confirmed. See you soon!',
  token: 't'.repeat(43),
};

export const SEEN: PublicBookingOut = {
  business_name: 'Salón Lucía',
  logo_url: '',
  number: BOOKED.number,
  status: 'confirmed',
  start: BOOKED.start,
  end: BOOKED.end,
  timezone: BOOKED.timezone,
  services: BOOKED.services,
  service_names: BOOKED.service_names,
  staff_name: BOOKED.staff_name,
  can_cancel: true,
  cancel_until: '2030-03-04T10:00:00+01:00',
  cancellation_policy: 'Cancel 24 h ahead.',
};
