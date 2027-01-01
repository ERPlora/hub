// Reservations (RESERVATION-F03): a reservation opens in its window over the list with an address of its own
// (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when it is not on the page of
// the list, read by its id. Only who may change reservations opens one, as a tap on its row. The window carries «Copy
// link» and fills a phone's screen; «New reservation» is the usual sheet, empty and without an address.
import { afterEach, describe } from 'vitest';

import { EMPLOYEE, type MountOptions, mountReservation, page } from '../__tests__/mount-reservation';
import { dayOut, reservationRow, settingsOut } from '../__tests__/rows';
import ReservationFormModal from '../components/ReservationFormModal.vue';
import type { ReservationDetailOut, ReservationOut } from '../../../../frontend/generated/operation-types/reservation';
import ReservationsPage from './ReservationsPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const ROWS = [reservationRow(), reservationRow({ id: 'r2', guest_name: 'Marta Ruiz', time: '21:00:00' })];

describe('ReservationsPage: the reservation open in its window has its own address', () => {
  // A read by id answers the reservation with the words the book names it by.
  itOpensItsRecordAtItsAddress<ReservationOut | ReservationDetailOut>({
    mount: async (options: MountOptions) => {
      const m = await mountReservation(ReservationsPage, { path: '/reservation/reservations', ...options });
      await m.live();
      await m.result('reservation.settings.get', settingsOut());
      await m.result('reservation.availability.day', dayOut());
      await m.result('reservation.reservation.list', page(ROWS));
      return m;
    },
    rows: ROWS,
    elsewhere: { ...reservationRow({ id: 'r9', guest_name: 'Pablo Gil' }), label: 'Pablo Gil · 20:00' },
    detail: '/api/reservation/reservations/detail',
    link: (id) => `/reservation/reservations?open=${id}&modal=record`,
    window: ReservationFormModal,
    prop: 'reservation',
    reader: { ...EMPLOYEE, permissions: ['reservation.view_reservation'] },
  });
});
