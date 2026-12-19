// The cash register sessions' list hands its table the query it reads with (BASE-F138, REPORTS-F09): the table's
// «Download» and the pieces of its toolbar («Analyze») read every session with the search, the filters and the order
// it has set, never the page on screen.
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { ADMIN, flush } from '../__tests__/mount-cash-register';
import { mountSessions } from '../__tests__/sessions-page';

describe('SessionsPage: the query of the list', () => {
  it('is the sessions with the search, the filters and the order the list has set, never its page', async () => {
    const s = await mountSessions({ session: ADMIN });
    s.table().vm.$emit('update:filters', { status: 'closed', difference_max: '-0,01' });
    s.table().vm.$emit('update:search', ' 261014 ');
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'cash_register.session.list',
      params: { status: 'closed', difference_max: -1, search: '261014', sort: 'opened_at', dir: 'desc' },
    });
  });
});
