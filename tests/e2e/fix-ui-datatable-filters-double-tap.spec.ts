// flow: FLOW-F02 CUSTOMER-F02
// On a tablet held sideways the filters panel of a list sits beside it, and the list narrows; «Aplicar» closes the
// panel and the list widens at once to the edge. A tablet often repeats a tap, and the second tap of a double tap on
// «Aplicar» landed on what the list had put under the finger: «Hacer una copia» of an automation (a copy nobody asked
// for) or «Página siguiente» of the customers. Here «Aplicar» is tapped twice on the same spot, on the QA's tablet
// (2560x1600, the app's window 1280x761) and on a screen as wide in CSS pixels: the second tap still lands on the list,
// and only the filter is applied. A list slow to apply its filters keeps the page busy, and the tablet got to a second
// tap made 200 ms after the first only 520 to 900 ms later: that one is still the same double tap.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { cleanUp, createCard, e2eName } from './customer-helpers';
import { choose, deleteFlowsNamed } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { settled, untilStill } from './still';

const TAG = 'E2E Double tap';
/** The QA's Lenovo held sideways, as the native app's window, and a screen of its pixels. */
const LANDSCAPES = [
  { label: '1280x761', width: 1280, height: 761 },
  { label: '2560x1600', width: 2560, height: 1600 },
];
/** Enough paused automations to run past the bottom of the screen at both sizes. */
const AUTOMATIONS = 30;
/** Customers for two pages of ten. */
const CUSTOMERS = 12;
/** How long a list slow to apply its filters keeps the page busy once «Aplicar» closed the panel. */
const SLOW_LIST_MS = 700;
/** The quick list, and one slow to apply its filters. */
const PACES = [
  { label: '', busyMs: 0 },
  { label: ' slow to apply them', busyMs: SLOW_LIST_MS },
];

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => {
  deleteFlowsNamed(TAG);
  cleanUp();
});

/** A new automation of the hub, paused as every new one is. */
async function pausedFlow(context: BrowserContext, name: string): Promise<void> {
  const created = await api(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'manual' }, steps: [{ id: 's1', kind: 'ask', title: `${name}?` }] });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
}

/** Every click the page receives from now on, by the `data-testid` of what it landed on. */
async function watchLandings(page: Page): Promise<() => Promise<Array<string | null>>> {
  type Landings = Window & { e2eLandings?: Array<string | null> };
  await page.evaluate(() => {
    (window as Landings).e2eLandings = [];
    document.addEventListener(
      'click',
      (event) => (window as Landings).e2eLandings!.push((event.target as Element | null)?.closest('[data-testid]')?.getAttribute('data-testid') ?? null),
      { capture: true },
    );
  });
  return () => page.evaluate(() => (window as Landings).e2eLandings ?? []);
}

/** The commands (POST to the API) the page sends from now on. */
function commandsSent(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && path.startsWith('/api/') && !path.startsWith('/api/live')) sent.push(path);
  });
  return sent;
}

/** The middle of «Aplicar» of `table`'s filters, wholly on the screen. */
async function applySpot(page: Page, table: string): Promise<{ x: number; y: number }> {
  const apply = shown(page).locator(`[data-testid="${table}-filters-apply"]`);
  await expect(apply).toBeInViewport({ ratio: 1 });
  const box = (await apply.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Taps «Aplicar» of `table`'s filters twice on the same spot, as a tablet repeats a tap; what each tap landed on. */
async function doubleTapApply(page: Page, table: string): Promise<Array<string | null>> {
  const { x, y } = await applySpot(page, table);
  const landings = await watchLandings(page);
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await settled(page);
  return landings();
}

/** From now on «Aplicar» of `table`, once it has closed the panel, keeps the page busy for `ms`. */
async function slowToApply(page: Page, table: string, ms: number): Promise<void> {
  await page.evaluate(
    ({ testid, ms }) =>
      document.addEventListener('click', (event) => {
        if (!(event.target as Element | null)?.closest(`[data-testid="${testid}"]`)) return;
        const until = performance.now() + ms;
        while (performance.now() < until) {
          // busy redrawing the list
        }
      }),
    { testid: `${table}-filters-apply`, ms },
  );
}

/** Taps «Aplicar» of `table` twice on the same spot 150 ms apart by the screen's clock, while the page is busy for
 *  `busyMs` after the first: the second tap reaches the page late, as on the QA's tablet. What each tap landed on. */
async function doubleTapApplyBusy(page: Page, table: string, busyMs: number): Promise<Array<string | null>> {
  const { x, y } = await applySpot(page, table);
  const landings = await watchLandings(page);
  await slowToApply(page, table, busyMs);
  const cdp = await page.context().newCDPSession(page);
  const touched = Date.now() / 1000;
  for (const timestamp of [touched, touched + 0.15]) {
    for (const type of ['mousePressed', 'mouseReleased'] as const) {
      await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, timestamp });
    }
  }
  await cdp.detach();
  await settled(page);
  return landings();
}

for (const size of LANDSCAPES) {
  test(`FLOW-F02 a double tap on «Aplicar» of the automations' filters only filters, at ${size.label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/flow/automations');
    try {
      for (let n = 1; n <= AUTOMATIONS; n++) await pausedFlow(context, `${TAG} ${size.label} ${String(n).padStart(2, '0')}`);
      await openWhenFree(page, `${A}/flow/automations`);
      const ours = shown(page).locator('[data-testid=flow-list-row]').filter({ hasText: `${TAG} ${size.label}` });
      await expect(ours.first()).toBeVisible();
      await shown(page).locator('[data-testid="flow-list-filters-toggle"]').click();
      await expect(shown(page).locator('[data-testid="flow-list-filters-panel"]')).toBeVisible();
      await untilStill(page);
      await choose(page, 'flow-list-filter-state', 'Solo las que están en pausa');
      const commands = commandsSent(page);

      const [first, second] = await doubleTapApply(page, 'flow-list');
      await capture(page, `hub-3702-automations-after-double-tap-${size.label}`);

      expect(first).toBe('flow-list-filters-apply');
      expect(second, 'the second tap lands on the list, where «Aplicar» was').toMatch(/^flow-list-/);
      await expect(shown(page).locator('[data-testid="flow-list-filters-panel"]')).toHaveCount(0);
      expect(commands, 'the second tap ran an action of the list').toEqual([]);
      expect(new URL(page.url()).pathname, 'the second tap opened an automation').toBe('/flow/automations');
      expect(new URL(page.url()).searchParams.get('state')).toBe('paused');
    } finally {
      await context.close();
    }
  });

  for (const pace of PACES) test(`CUSTOMER-F02 a double tap on «Aplicar» of the customers' filters${pace.label} stays on the first page, at ${size.label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const word = e2eName(`Doble${pace.busyMs ? ' lenta' : ''} ${size.label}`);
    const { context, page } = await signedInSpanish(browser, size, '/customer/customers');
    try {
      for (let n = 1; n <= CUSTOMERS; n++) await createCard(context, { name: `${word} ${String(n).padStart(2, '0')}` });
      await openWhenFree(page, `${A}/customer/customers?size=10&search=${encodeURIComponent(word)}`);
      await expect(shown(page).locator('[data-testid=customer-list-row]')).toHaveCount(10);
      await shown(page).locator('[data-testid="customer-list-filters-toggle"]').click();
      await expect(shown(page).locator('[data-testid="customer-list-filters-panel"]')).toBeVisible();
      await untilStill(page);
      await choose(page, 'customer-list-filter-is_active', 'Activos');

      const [first, second] = pace.busyMs ? await doubleTapApplyBusy(page, 'customer-list', pace.busyMs) : await doubleTapApply(page, 'customer-list');
      await capture(page, `hub-3702-customers-after-double-tap${pace.busyMs ? '-slow' : ''}-${size.label}`);
      await saveSessionForTheSweep(context);

      expect(first).toBe('customer-list-filters-apply');
      expect(second, 'the second tap lands on the list, where «Aplicar» was').toMatch(/^customer-list-/);
      await expect(shown(page).locator('[data-testid="customer-list-filters-panel"]')).toHaveCount(0);
      const address = new URL(page.url());
      expect(address.searchParams.get('is_active')).toBe('true');
      expect(address.searchParams.get('page'), 'the second tap turned the page').toBeNull();
      await expect(shown(page).locator('.data-table__pager-info')).toContainText('1–10');
    } finally {
      await context.close();
    }
  });
}
