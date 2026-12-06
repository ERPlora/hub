// Apps when an app says why its switch cannot move (BASE-F25): on a tablet or a desk the «Status» column gives the
// reason room enough to read it as a sentence; on a phone it stays narrow, so the switch keeps its place beside the app.
// The page decides by its own width, never the window's. The browser lays it out
// (tests/e2e/fix-hub-apps-refused-outside-spain.spec.ts); this keeps what the page asks of the table.
import { columnHeaders } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { app } from '../__tests__/app-row';
import { freshEachTest, LIST, type Mounted, open, TAX } from '../__tests__/apps-page';
import { narrowPage } from '../__tests__/narrow-page';
import { layOutTables, PHONE_BOX_PX } from '../__tests__/table-box';

vi.mock('@erplora/ui/shell', (actual) => import('../__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/apps-page-spies')).componentsWithConfirmSpy(importOriginal));
vi.mock('../lib/access', async (importOriginal) => (await import('../__tests__/apps-page-spies')).accessWithSessionSpy(importOriginal));

freshEachTest();

const REFUSED = app('verifactu', { name: 'VeriFactu', refusal: 'VeriFactu can’t be turned off once it’s on.' });

/** The width the page asks for the «Status» column. */
const stateWidth = (m: Mounted) =>
  (m.wrapper.findComponent({ name: 'DataTable' }).props('columns') as { key: string; minWidth?: string }[]).find((c) => c.key === 'state')?.minWidth;

describe('the «Status» column of Apps, with a reason under a switch', () => {
  afterEach(() => {
    narrowPage.value = false;
    vi.restoreAllMocks();
  });

  // 16rem: the column's padding taken off, the reason itself is 15rem (240 px) wide.
  it('on a wide page gives the reason the room of a sentence', async () => {
    const m = await open('/apps');
    await m.result(m.call, 'base.app.list', { ...LIST, apps: [REFUSED, TAX] });
    expect(stateWidth(m)).toBe('16rem');
  });

  it('on a phone stays narrow, and the switch stays beside the app', async () => {
    narrowPage.value = true;
    layOutTables(PHONE_BOX_PX);
    const m = await open('/apps');
    await m.result(m.call, 'base.app.list', { ...LIST, apps: [REFUSED, TAX] });
    expect(stateWidth(m)).toBe('4rem');
    expect(columnHeaders(m.wrapper)).toEqual(['App', 'Category', 'Status']);
  });

  it('with no reason to read, it is narrow on any page', async () => {
    const m = await open('/apps');
    await m.result(m.call, 'base.app.list', { ...LIST, apps: [TAX] });
    expect(stateWidth(m)).toBe('4rem');
  });
});
