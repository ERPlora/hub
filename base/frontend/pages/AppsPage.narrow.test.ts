// Apps on a narrow page (BASE-F18, F25): the switch has a column of its own that only the app's name outlasts, so it
// stays in the row on any phone, while the «Status» column (its pill, «Upgrade plan», «Retry» and the reason) waits
// under the row and reads there whole. The page decides by its own width, never the window's. The browser lays it out
// (tests/e2e/fix-hub-apps-refused-outside-spain.spec.ts); this keeps what the page asks of the table.
import { columnHeaders, layOutBox, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { app } from '../__tests__/app-row';
import { freshEachTest, LIST, type Mounted, open, rowOf, TAX } from '../__tests__/apps-page';
import { EMPLOYEE } from '../__tests__/mount-base';
import { layOutPhone } from '../../../frontend/testing/table-box';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/apps-page-spies')).componentsWithConfirmSpy(importOriginal));
vi.mock('../lib/access', async (importOriginal) => (await import('../__tests__/apps-page-spies')).accessWithSessionSpy(importOriginal));

freshEachTest();

const NEVER_OFF = 'VeriFactu can’t be turned off once it’s on.';
const REFUSED = app('verifactu', { name: 'VeriFactu', refusal: NEVER_OFF });

/** The width the page asks for the «Status» column. */
const stateWidth = (m: Mounted) =>
  (m.wrapper.findComponent({ name: 'DataTable' }).props('columns') as { key: string; minWidth?: string }[]).find((c) => c.key === 'state')?.minWidth;

describe('the switch of Apps on a phone', () => {
  afterEach(() => vi.restoreAllMocks());

  it('stays in the row at 390 px, beside the app, and the state reads under it with its text', async () => {
    layOutPhone();
    const m = await open('/apps#all');
    await m.result(m.call, 'base.app.list', LIST);
    expect(columnHeaders(m.wrapper)).toEqual(['App', 'Turn on']);
    expect(rowOf(m, 'tax').find('ion-toggle').exists()).toBe(true);
    expect(await openRow(m.wrapper, 'tax')).toMatchObject({ Status: 'Active' });
  });

  it('stays in the row in a box of 334 px, and on a 360 px phone', async () => {
    for (const [box, window] of [
      [334, 368],
      [326, 360],
    ]) {
      layOutBox(box, window);
      const m = await open('/apps#all');
      await m.result(m.call, 'base.app.list', LIST);
      expect(columnHeaders(m.wrapper)).toEqual(['App', 'Turn on']);
      m.wrapper.unmount();
    }
  });

  it('in Spanish its column is «Activar»', async () => {
    layOutPhone();
    const m = await open('/apps', { locale: 'es' });
    await m.result(m.call, 'base.app.list', LIST);
    expect(columnHeaders(m.wrapper)).toEqual(['App', 'Activar']);
  });

  it('keeps its place when a paid app offers «Upgrade plan»: it waits with the state, and in «⋮»', async () => {
    layOutPhone();
    const m = await open('/apps#all');
    await m.result(m.call, 'base.app.list', LIST);
    expect(rowOf(m, 'stock').find('[data-testid="apps-row-stock-plans"]').exists()).toBe(false);
    await openRow(m.wrapper, 'stock');
    expect(m.wrapper.find('[data-testid="apps-row-detail"] [data-testid="apps-row-stock-plans"]').text()).toBe('Upgrade plan');
  });

  it('the reason it cannot move reads whole under the row', async () => {
    layOutPhone();
    const m = await open('/apps');
    await m.result(m.call, 'base.app.list', { ...LIST, apps: [REFUSED, TAX] });
    expect(columnHeaders(m.wrapper)).toEqual(['App', 'Turn on']);
    expect((await openRow(m.wrapper, 'verifactu')).Status).toBe(`Active${NEVER_OFF}`);
  });

  it('who does not run the business has no switch, and no column for it', async () => {
    const m = await open('/apps', { session: EMPLOYEE });
    await m.result(m.call, 'base.app.list', LIST);
    expect(columnHeaders(m.wrapper)).not.toContain('Turn on');
  });
});

describe('the «Status» column of Apps, with a reason to read', () => {
  // 16rem: the column's padding taken off, the reason itself is 15rem (240 px) wide.
  it('gives the reason the room of a sentence', async () => {
    const m = await open('/apps');
    await m.result(m.call, 'base.app.list', { ...LIST, apps: [REFUSED, TAX] });
    expect(stateWidth(m)).toBe('16rem');
  });

  it('with no reason to read, it is narrow', async () => {
    const m = await open('/apps');
    await m.result(m.call, 'base.app.list', { ...LIST, apps: [TAX] });
    expect(stateWidth(m)).toBe('6rem');
  });
});
