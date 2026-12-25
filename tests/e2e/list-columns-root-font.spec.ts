// flow: BASE-F42, BASE-F81 — Safari on an iPhone gives the page a root font of 17px where Chrome on Android gives 16:
// Ionic sets the page's font to the system's body text (-apple-system-body), which only WebKit on iOS reads. A list
// shows the same columns on both phones at the same width: «Nivel» beside the time of each event in System › Logs, and
// «Estado» beside each person in Employees › Staff.
import { expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { forgetFailed, plantFailed } from './failed-events';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { untilStill } from './still';
import { expectWhole, type Painted, steady } from './table-columns';

const TAG = 'e2e-list-columns-root-font';

const LISTS = [
  { name: 'System › Logs', next: '/system#logs', testid: 'system-log', expected: ['Hora', 'Nivel'], widths: [375, 390] },
  { name: 'Employees › Staff', next: '/employees', testid: 'people', expected: ['Usuario', 'Estado'], widths: [360, 375] },
] as const;

/** Events of hub `a` the log reads as information, the longest level («Información»), and one failed, an error. */
function plantEvents(): void {
  for (let i = 0; i < 3; i++) {
    psql(
      'insert into live_outboxevent (id, scope_kind, scope_key, name, payload, actor, created_at, delivered_at) ' +
        `values (gen_random_uuid(), 'host', 'a', 'sale.sale.completed', '{\\"e2e\\": \\"${TAG}\\"}', 'e2e', now(), now())`,
      'a',
    );
  }
  plantFailed(TAG, 'a', 'Conflict: Set up the issuer first.');
}

test.beforeAll(() => {
  forgetFailed(TAG, ['a']);
  plantEvents();
});
test.afterAll(() => forgetFailed(TAG, ['a']));

/** What Safari on an iPhone does that Chrome does not, at the iPhone's default text size: WebKit on iOS supports
 *  `-webkit-touch-callout`, so Ionic gives the page the system's body text, 17px. */
async function asOnAnIphone(page: Page, next: string): Promise<void> {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((...args: [string, string?]) =>
      /-webkit-touch-callout/.test(args.join(':')) || supports(...(args as [string, string]))) as typeof CSS.supports;
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = 'html { font-size: 17px !important; }';
      document.head.append(style);
    });
  });
  await openWhenFree({ goto: () => page.reload() }, next);
}

/** What the list paints, column by column, once it stops moving, with the page's root font at `rootPx`. */
async function paintedAt(page: Page, testid: string, rootPx: string): Promise<Painted> {
  const table = shown(page).locator(`.data-table:has([data-testid="${testid}-row"]), .data-table[data-testid="${testid}"]`).first();
  // A page loaded again on a busy machine can take a while to paint its first row.
  await expect(table.locator('tbody tr.data-table__row').first()).toBeVisible({ timeout: 30_000 });
  await untilStill(page);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(rootPx);
  return steady(table);
}

const labelsOf = (seen: Painted): string[] => seen.columns.map((column) => column.label);

for (const list of LISTS) {
  for (const width of list.widths) {
    test(`${list.name} at ${width}px shows on an iPhone the columns it shows on Android`, async ({ browser }) => {
      const { context, page } = await signedInSpanish(browser, { width, height: 740 }, list.next);
      try {
        await saveSessionForTheSweep(context);
        const android = await paintedAt(page, list.testid, '16px');
        expect(labelsOf(android)).toEqual(list.expected);
        await asOnAnIphone(page, list.next);
        const iphone = await paintedAt(page, list.testid, '17px');
        expect(labelsOf(iphone)).toEqual(labelsOf(android));
        expectWhole(iphone, [...list.expected]);
        await capture(page, `LIST-COLUMNS-ROOT-FONT-${list.testid}-${width}-iphone`);
      } finally {
        await context.close();
      }
    });
  }
}
