// «Analyze» of the cash register sessions: a new report with the sessions and the filters the list has set, for whoever
// may ask for reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { ADMIN, flush } from '../__tests__/mount-cash-register';
import { mountSessions } from '../__tests__/sessions-page';
import { analyze, analyzeOffered, ONLY_WITH_REPORTS, withReports } from '../../../../base/frontend/__tests__/analyze';

describe('SessionsPage: «Analyze»', () => {
  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(await analyzeOffered((session) => mountSessions({ session }), 'cash-register-sessions-analyze', ADMIN)).toEqual(ONLY_WITH_REPORTS);
  });

  it('opens a new report on the whole time, as the list shows every session, with its filters as the list shows them', async () => {
    const s = await mountSessions({ session: withReports(ADMIN) });
    s.table().vm.$emit('update:filters', { status: 'closed', difference_max: '-0,01' });
    s.table().vm.$emit('update:search', ' 261014 ');
    await flush();
    expect(await analyze(s, 'cash-register-sessions-analyze')).toEqual({
      sources: [
        { key: 'cash_sessions', params: { status: 'closed', difference_max: -1, search: '261014' }, shown: ['Status: Closed', 'Difference ≤ -0,01', '“261014”'] },
      ],
      period: '',
      path: '/reports/reports/r-1',
    });
  });
});
