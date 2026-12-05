// «Analyze» of the cash register sessions: a new report with the sessions and the filters the list has set, for whoever
// may ask for reports while Reports is on.
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { ADMIN, flush, mountCash, type MountOptions } from '../__tests__/mount-cash-register';
import SessionsPage from './SessionsPage.vue';
import { analyze, withReports, withReportsOff } from '../../../../base/frontend/__tests__/analyze';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

async function setup(options: MountOptions = {}) {
  const m = await mountCash(SessionsPage, { path: '/cash_register/sessions', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const button = () => m.wrapper.find('[data-testid="cash-register-sessions-analyze"]');
  return { ...m, table, button };
}

describe('SessionsPage: «Analyze»', () => {
  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(accessibleName((await setup({ session: withReports(ADMIN) })).button().element)).toBe('Analyze');
    expect((await setup({ session: withReportsOff(ADMIN) })).button().exists()).toBe(false);
    expect((await setup({ session: ADMIN })).button().exists()).toBe(false);
  });

  it('opens a new report with the sessions, their filters and their search, without the sort or the page', async () => {
    const s = await setup({ session: withReports(ADMIN) });
    s.table().vm.$emit('update:filters', { status: 'closed', difference_max: '-0,01' });
    s.table().vm.$emit('update:search', ' 261014 ');
    await flush();
    expect(await analyze(s, 'cash-register-sessions-analyze')).toEqual({
      sources: [{ key: 'cash_sessions', params: { status: 'closed', difference_max: -1, search: '261014' } }],
      path: '/reports/reports/r-1',
    });
  });
});
