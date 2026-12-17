// Kitchen → Stations and Tickets (KITCHEN-F01, KITCHEN-F11): a station and a ticket open in their window over the list
// with an address of their own (`open=<id>&modal=record`, kept by the table): a reload or a link opens them again,
// also when they are not on the page of the list, read by their id. A station opens for whoever manages them, as a tap
// on its row; a ticket's detail, for everyone who sees the tickets. Both windows carry «Copy link» and fill a phone's
// screen; «New station» is the usual sheet, empty and without an address, and «New ticket» is another window.
import { afterEach, describe } from 'vitest';

import { business, row, SETTINGS, station, ticket } from '../__tests__/kitchen';
import { EMPLOYEE, type MountOptions, mountKitchen, page } from '../__tests__/mount-kitchen';
import StationFormModal from '../components/StationFormModal.vue';
import TicketDetailModal from '../components/TicketDetailModal.vue';
import StationsPage from './StationsPage.vue';
import TicketsPage from './TicketsPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

/** What the window of a station reads as it opens. */
const WINDOW_READS: Record<string, [number, unknown]> = {
  '/api/kitchen/stations/printers': [200, { names: [] }],
  '/api/kitchen/routing/catalog': [200, { categories: [], products: [] }],
};
const STATIONS = [station('st-grill', { name: 'Grill' }), station('st-bar', { name: 'Bar' })];
const TICKETS = [row('t1'), row('t2', { number: '20261014-0013', short_number: '0013' })];

describe('StationsPage: the station open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress({
    mount: async (options: MountOptions) => {
      const m = await mountKitchen(StationsPage, { path: '/kitchen/stations', ...options, answers: { ...WINDOW_READS, ...options.answers } });
      await m.live();
      await m.result('kitchen.station.list', page(STATIONS), { sort: 'sort_order' });
      return m;
    },
    rows: STATIONS,
    elsewhere: station('st-pass', { name: 'Pass' }),
    detail: '/api/kitchen/stations/detail',
    query: (id) => ({ station_id: id }),
    link: (id) => `/kitchen/stations?open=${id}&modal=record`,
    window: StationFormModal,
    prop: 'station',
    reader: EMPLOYEE,
    create: 'primaryAction',
  });
});

describe('TicketsPage: the ticket open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress({
    mount: async (options: MountOptions) => {
      const m = await mountKitchen(TicketsPage, { path: '/kitchen/tickets', ...options });
      await m.live();
      await m.result('kitchen.settings.get', SETTINGS);
      await m.result('base.business.get', business());
      await m.result('kitchen.ticket.list', page(TICKETS));
      return m;
    },
    rows: TICKETS,
    elsewhere: row('t9', { number: '20261014-0099', short_number: '0099' }),
    detail: '/api/kitchen/tickets/detail',
    query: (id) => ({ ticket_id: id }),
    answer: (r) => ticket(r.id),
    link: (id) => `/kitchen/tickets?open=${id}&modal=record`,
    window: TicketDetailModal,
    prop: 'ticketId',
    holds: (r) => r.id,
    edit: 'detail',
    create: null,
  });
});
