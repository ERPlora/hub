// flow: FLOW-F02 BASE-F42
// A list longer than the screen keeps «Limpiar» and «Aplicar» of its filters panel in view as the panel opens, with
// the page where it was. From 834 px wide the panel sits beside the list, as tall as the table: on a long list its
// footer fell below the screen, and a filter chosen there never reached the list. Seen on Automations (in four sizes,
// the tablet in landscape among them) and on System › Logs, another list that grows with its rows.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { choose, deleteFlowsNamed, manualFlow, signedIn } from './flow-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';

const TAG = 'E2E FiltersOnScreen';
/** The QA's Lenovo tablet in landscape: the window of the native app. */
const LANDSCAPE = { label: '1280x761', width: 1280, height: 761 };
/** Enough automations for the list to run past the bottom of the screen at every size. */
const MANY = 16;

test.beforeAll(async ({ browser }) => {
  deleteFlowsNamed(TAG);
  const { context } = await signedIn(browser, '/flow/automations', LANDSCAPE);
  try {
    for (let n = 1; n <= MANY; n++) {
      await manualFlow(context, `${TAG} ${n}`, [{ id: 's1', kind: 'ask', title: `${TAG} ${n}?` }], []);
    }
  } finally {
    await context.close();
  }
});
test.afterAll(() => deleteFlowsNamed(TAG));

/** The owner in Spanish on `path`: signed in on Home, then `path` opened again while the business says it is busy
 *  (Automations reads its whole catalog as it opens, and a loaded machine keeps the one transaction of the plan). */
async function spanishOn(browser: Browser, viewport: { width: number; height: number }, path: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'es-ES' });
  const page = await context.newPage();
  await login(page, A, '/');
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await openWhenFree(page, `${A}${path}`);
  await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
  return { context, page };
}

/** How far the page on view has scrolled. */
function scrolled(page: Page): Promise<number> {
  return shown(page)
    .locator('ion-content')
    .first()
    .evaluate(async (content) => {
      const scroller = await (content as HTMLElement & { getScrollElement(): Promise<HTMLElement> }).getScrollElement();
      return scroller.scrollTop;
    });
}

/** The last row of `table` ends below the screen: the case the panel has to stand. */
async function runsPastTheScreen(page: Page, table: string, height: number): Promise<void> {
  const last = await shown(page).locator(`[data-testid="${table}-row"]`).last().boundingBox();
  expect(last, 'the last row is laid out').not.toBeNull();
  expect(last!.y + last!.height, 'the list runs past the bottom of the screen').toBeGreaterThan(height);
}

/** Opens the filters of `table`: «Limpiar» and «Aplicar» are on screen at once, with the page where it was. */
async function openedOnScreen(page: Page, table: string): Promise<Locator> {
  const before = await scrolled(page);
  await shown(page).locator(`[data-testid="${table}-filters-toggle"]`).click();
  await expect(shown(page).locator(`[data-testid="${table}-filters-panel"]`)).toBeVisible();
  await untilStill(page);
  const apply = shown(page).locator(`[data-testid="${table}-filters-apply"]`);
  await expect(apply, '«Aplicar» is on screen as the panel opens').toBeInViewport({ ratio: 1 });
  await expect(shown(page).locator(`[data-testid="${table}-filters-clear"]`)).toBeInViewport({ ratio: 1 });
  expect(await scrolled(page), 'the page stays where it was').toBe(before);
  return apply;
}

for (const viewport of [LANDSCAPE, ...THREE_SIZES]) {
  test(`FLOW-F02 a long list of automations shows «Aplicar» of its filters, and «El reloj» narrows it, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { context, page } = await spanishOn(browser, viewport, '/flow/automations');
    try {
      const ours = shown(page).locator('[data-testid=flow-list-row]').filter({ hasText: TAG });
      await expect(ours).toHaveCount(MANY);
      await runsPastTheScreen(page, 'flow-list', viewport.height);
      const apply = await openedOnScreen(page, 'flow-list');
      await choose(page, 'flow-list-filter-trigger_kind', 'El reloj');
      await expect(apply, '«Aplicar» stays on screen once a filter is chosen').toBeInViewport({ ratio: 1 });
      await capture(page, `hub-3577-flow-filters-${viewport.label}`);
      await apply.click();
      await expect(ours, 'none of them starts with the clock').toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

test(`BASE-F42 the system log shows «Aplicar» of its filters, and «Error» narrows it, at ${LANDSCAPE.label}`, async ({ browser }) => {
  test.setTimeout(150_000);
  const { context, page } = await spanishOn(browser, LANDSCAPE, '/system#logs');
  try {
    const info = shown(page).locator('[data-testid=system-log-level]').filter({ hasText: 'Información' });
    await expect(info.first()).toBeVisible();
    await runsPastTheScreen(page, 'system-log', LANDSCAPE.height);
    const apply = await openedOnScreen(page, 'system-log');
    await choose(page, 'system-log-filter-level', 'Error');
    await expect(apply).toBeInViewport({ ratio: 1 });
    await capture(page, `hub-3577-system-log-filters-${LANDSCAPE.label}`);
    await apply.click();
    await expect(info, 'only errors are left').toHaveCount(0);
  } finally {
    await context.close();
  }
});
