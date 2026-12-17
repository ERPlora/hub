// Payments → Payment methods (PAYMENT-F05): a payment method opens in its window over the list with an address of its
// own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when it is not on the page
// of the list, read by its id. Only who records payments opens one, as a tap on its row. The window reads the whole
// method as it opens, since the list masks its account. It carries «Copy link» and fills a phone's screen; «New
// method» is the usual sheet, empty and without an address.
import { afterEach, describe } from 'vitest';

import { method } from '../__tests__/method';
import { EMPLOYEE, type MountOptions, mountPayment, page } from '../__tests__/mount-payment';
import MethodFormModal from '../components/MethodFormModal.vue';
import MethodsPage from './MethodsPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const ROWS = [method('m1'), method('m2', { name: 'Cash drawer', method_type: 'cash', bank_account_ref: '' })];

describe('MethodsPage: the payment method open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress({
    mount: async (options: MountOptions) => {
      const m = await mountPayment(MethodsPage, { path: '/payment/methods', ...options });
      await m.live();
      await m.result('payment.method.list', page(ROWS));
      return m;
    },
    rows: ROWS,
    elsewhere: method('m9', { name: 'Bizum' }),
    detail: '/api/payment/methods/detail',
    link: (id) => `/payment/methods?open=${id}&modal=record`,
    window: MethodFormModal,
    prop: 'method',
    reader: EMPLOYEE,
    windowReads: true,
  });
});
