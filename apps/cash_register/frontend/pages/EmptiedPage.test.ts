// Cash register → Sessions and the lines of a session: a page of the list emptied elsewhere steps back.
import { afterEach, describe } from 'vitest';

import { mountCash } from '../__tests__/mount-cash-register';
import SessionLines from '../components/SessionLines.vue';
import SessionsPage from './SessionsPage.vue';
import { itStepsBackFromAnEmptiedPage } from '../../../../frontend/testing/emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Sessions', () => {
  itStepsBackFromAnEmptiedPage({ mount: (path) => mountCash(SessionsPage, { path }), path: '/cash_register/sessions', list: 'cash_register.session.list' });
});

describe('The lines of a session', () => {
  const props = { query: { session_id: 's1' }, testid: 'session-lines', emptyMessage: 'No lines.', routeQuery: true };
  itStepsBackFromAnEmptiedPage({ mount: (path) => mountCash(SessionLines, { path, props }), path: '/cash_register/sessions/s1', list: 'cash_register.movement.list' });
});
