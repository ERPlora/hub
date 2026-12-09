// The query of a list its table searches and filters in the browser (Employees, Roles, the event log): what the
// table's «Download» and «Analyze» read, with the search trimmed and the filters in use, never an empty one.
import { describe, expect, it } from 'vitest';

import { browserListQuery } from './browser-list-query';

describe('browserListQuery', () => {
  it('is the read alone until the table is searched or filtered', () => {
    expect(browserListQuery('base.event.list').listQuery.value).toEqual({ operation: 'base.event.list', params: {} });
  });

  it('follows the search trimmed and the filters in use, and drops them once cleared', () => {
    const list = browserListQuery('base.event.list');
    list.searched(' kitchen ');
    list.filtered({ level: 'error', app: '' });
    expect(list.listQuery.value).toEqual({ operation: 'base.event.list', params: { level: 'error', search: 'kitchen' } });
    list.searched('   ');
    list.filtered({});
    expect(list.listQuery.value).toEqual({ operation: 'base.event.list', params: {} });
  });
});
