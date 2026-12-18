// Redsys › Online payments: a page of the list emptied elsewhere steps back.
import { afterEach, describe } from 'vitest';

import { mountRedsys } from '../__tests__/mount-redsys';
import PaymentsPage from './PaymentsPage.vue';
import { itStepsBackFromAnEmptiedPage } from '../../../../frontend/testing/emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Online payments', () => {
  itStepsBackFromAnEmptiedPage({ mount: (path) => mountRedsys(PaymentsPage, { path }), path: '/redsys/payments', list: 'redsys.payment.list' });
});
