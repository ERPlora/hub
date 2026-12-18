// On a phone every list of the Hub grows at the end of its scroll, past the 100 rows the server gives at once (one live
// window per 100, `useServerTable` or `useTablePages` with `useLiveList`); none turns into pages. The DataTable pages a
// phone only when it is given `maxWindow`, so this guard reads the sources of base and of every app for one.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const GROWS =
  'a phone grows every list to its end: drop the DataTable’s maxWindow and read the list through useServerTable ' +
  '(or useTablePages) and useLiveList';

const LONGEST_WINDOW = /\bmax-window\b|\bmaxWindow\b/;

function pagesAPhone(text: string): number[] {
  return text.split('\n').flatMap((line, index) => (LONGEST_WINDOW.test(line) ? [index + 1] : []));
}

describe('guardrail: a phone grows every list to its end, never pages it', () => {
  it('finds the longest window handed to a table, and nothing else', () => {
    expect(pagesAPhone(['<DataTable', '  :max-window="table.max"', '/>'].join('\n'))).toEqual([2]);
    expect(pagesAPhone('const paging = { page: 0, maxWindow: 100 };')).toEqual([1]);
    expect(pagesAPhone(['<DataTable :page-size="50" @load-more="more" />', 'const MAX_LIMIT = 100;'].join('\n'))).toEqual([]);
  });

  it('none is left in base or the apps', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), pagesAPhone), GROWS).toEqual({});
  }, NO_CLOCK);
});
