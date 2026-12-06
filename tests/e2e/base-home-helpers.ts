// What the specs of the Home (base-home.spec.ts and base-home.live.spec.ts) share: the three sizes they run at, and the
// helpers of the Home's walk and of its panels' rows in base-home.spec.ts.
import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { shot } from './captures';
import { panelAdded, panelTitle, spanishContext, spanishHome } from './home-helpers';
import { horizontalOverflow, shown } from './page-on-view';
import { untilStill } from './still';

export const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

/** The side menu is pinned from 992 px; below it is a drawer behind the bar's menu button. */
export const PINNED_MIN = 992;

/**
 * Counts the Ionic overlays sliding in or out: their animations run in shadow roots, out of
 * `document.getAnimations()` (as demo-flows.spec.ts). A present counts from `ionMount`, not from «will
 * present»: an inline overlay paints its content on mount and waits a frame before its animation starts.
 */
export function countMovingOverlays(): void {
  const w = window as unknown as { __overlaysMoving: number };
  w.__overlaysMoving = 0;
  const done = () => (w.__overlaysMoving = Math.max(0, w.__overlaysMoving - 1));
  document.addEventListener('ionMount', () => (w.__overlaysMoving += 1));
  for (const kind of ['Modal', 'Popover']) {
    document.addEventListener(`ion${kind}DidPresent`, done);
    document.addEventListener(`ion${kind}WillDismiss`, () => (w.__overlaysMoving += 1));
    document.addEventListener(`ion${kind}DidDismiss`, done);
  }
}

/**
 * The capture of a flow, once the screen settled: no overlay sliding, no animation running in the page nor in a
 * shadow root (the checklist's `ion-progress-bar` slides its bar there) — a shimmer that never ends aside — and
 * nothing of the Home still loading (its skeletons, «Loading widgets…»).
 */
export async function snap(page: Page, flow: string, width: number): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible, [data-testid="widgets-loading"]:visible')).toHaveCount(0);
  await page.waitForFunction(() => ((window as unknown as { __overlaysMoving?: number }).__overlaysMoving ?? 0) === 0);
  await untilStill(page);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${flow} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-1-${flow}-${width}`) });
}

/** The owner on the Home in Spanish at `viewport` with «Descuadres recientes» (`key`) added to the board and read: the
 *  context and page, the panel, and its bar of the session numbered `number`. The context is closed if it fails. */
export async function recentPanelInSpanish(
  browser: Browser,
  viewport: { width: number; height: number },
  key: string,
): Promise<{ context: BrowserContext; page: Page; panel: Locator; bar: (number: string) => Locator }> {
  const context = await spanishContext(browser, viewport);
  try {
    const page = await context.newPage();
    await spanishHome(page);
    const panel = await panelAdded(page, key);
    await expect(panelTitle(panel)).toHaveText('Descuadres recientes');
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    const bar = (number: string) =>
      panel.locator('[data-testid="widget-bar"]').filter({ has: page.locator('.widget-bar-label').getByText(number, { exact: true }) });
    return { context, page, panel, bar };
  } catch (error) {
    await context.close();
    throw error;
  }
}

/** A cash register session as its API answers it. */
export interface Session {
  id: string;
  number: string;
  expected_balance: number | null;
  difference: number | null;
}
