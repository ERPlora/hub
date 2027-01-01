// Redsys → Online payments: a payment opens in its window over the list with an address of its own
// (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when the page of the list does
// not show it, read by its id. Closing it takes it out of the address. Everyone who sees the payments opens one, as a
// tap on its row. The window carries «Copy link» and fills a phone's screen; the list has no «New».
import { afterEach, describe } from 'vitest';

import { type MountOptions, mountRedsys } from '../__tests__/mount-redsys';
import { DETAIL, PAID, pageOf, UNCONFIRMED } from '../__tests__/payments';
import PaymentDetailModal from '../components/PaymentDetailModal.vue';
import type { PaymentRowOut } from '../../../../frontend/generated/operation-types/redsys';
import PaymentsPage from './PaymentsPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('PaymentsPage: the payment open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress<PaymentRowOut>({
    mount: async (options: MountOptions) => {
      const m = await mountRedsys(PaymentsPage, { path: '/redsys/payments', ...options });
      await m.live();
      await m.result('redsys.payment.list', pageOf([PAID, UNCONFIRMED]));
      return m;
    },
    rows: [PAID, UNCONFIRMED],
    elsewhere: { ...PAID, id: 'p9', title: 'Table 15', order_number: '261200000009' },
    detail: '/api/redsys/payments/detail',
    answer: (row) => ({ ...DETAIL, ...row }),
    link: (id) => `/redsys/payments?open=${id}&modal=record`,
    window: PaymentDetailModal,
    prop: 'paymentId',
    holds: (row) => row.id,
    edit: null,
    create: null,
  });
});
