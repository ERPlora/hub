// flow: SALE-F28
// The filters panel of a list on Chrome on an Android tablet or phone. While a box has the cursor, Ionic keeps room
// for the on-screen keyboard under the page. Closing the keyboard with Android's own button leaves the cursor in the
// box, and that room stayed: the panel's footer, which sticks to the bottom of the screen, stayed where the keyboard
// had been, with «Clear» and «Apply» painted over the amount boxes, and a tap on «Apply» fell on the box underneath.
// The QA's path, in Sales › Sales: an unreadable «Total: from» applied, the panel opened again, the box corrected and
// the keyboard closed. The keyboard is the window growing shorter and back, as it does on the tablet.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { untilStill } from './still';
import { A } from './stack';

const KEY = 'FIX-UI-DATATABLE-FILTERS-KEYBOARD-CLOSED';
/** Ionic only keeps the keyboard's room in a phone's or a tablet's browser, which it tells by the user agent. */
const ANDROID_TABLET =
  'Mozilla/5.0 (Linux; Android 16; TB361FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TABLE = 'sales-table';
const FROM = 'total_min';
const SIZES = [
  { label: '820 sideways', viewport: { width: 1180, height: 820 } },
  { label: '820 upright', viewport: { width: 820, height: 1180 } },
  { label: '375', viewport: { width: 375, height: 667 } },
  { label: '1440', viewport: { width: 1440, height: 900 } },
] as const;

appsOnForTheFile(['sale']);

const hook = (page: Page, suffix: string): Locator => shown(page).locator(`[data-testid=${TABLE}-${suffix}]`);
/** The native box of «Total: from»: while Ionic brings a box into view it lays a copy of it on top. */
const box = (page: Page): Locator => hook(page, `filter-${FROM}`).locator('input:not(.cloned-input)');

type Rect = { top: number; bottom: number; left: number; right: number };

async function rectOf(locator: Locator): Promise<Rect> {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error(`${String(locator)} is not on screen`);
  return { top: Math.round(rect.y), bottom: Math.round(rect.y + rect.height), left: Math.round(rect.x), right: Math.round(rect.x + rect.width) };
}

const overlap = (a: Rect, b: Rect): boolean => a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;

const openPanel = (page: Page): Promise<void> => openFilters(page, TABLE);

/** The boxes of the panel that its footer covers. */
async function coveredFields(page: Page): Promise<string[]> {
  const footer = await rectOf(hook(page, 'filters-panel').locator('.data-table__drawer-foot'));
  const fields = hook(page, 'filters-panel').locator('.data-table__drawer-body [data-testid]');
  const covered: string[] = [];
  for (const field of await fields.all()) {
    if (!(await field.isVisible())) continue;
    if (overlap(await rectOf(field), footer)) covered.push((await field.getAttribute('data-testid')) ?? '?');
  }
  return covered;
}

/** Whether a finger on the middle of «Apply» lands on «Apply». */
async function applyTakesTheTap(page: Page): Promise<boolean> {
  return hook(page, 'filters-apply').evaluate((apply) => {
    const { left, top, width, height } = apply.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return !!hit && (apply === hit || apply.contains(hit));
  });
}

for (const { label, viewport } of SIZES) {
  test.describe(label, () => {
    test.use({ viewport, hasTouch: true, userAgent: ANDROID_TABLET });

    test(`at ${label}, after the keyboard closes over a corrected amount, «Apply» is back at the bottom of the panel and applies`, async ({ page }) => {
      await login(page, A, '/sale/sales');
      await saveSessionForTheSweep(page.context());
      await expect(hook(page, 'filters-toggle')).toBeVisible();

      await openPanel(page);
      const atRest = await rectOf(hook(page, 'filters-apply'));
      await box(page).fill('xyz');
      await hook(page, 'filters-apply').click();
      await expect(hook(page, 'filters-toggle')).toHaveAttribute('data-invalid', 'true');

      await openPanel(page);
      await box(page).tap();
      await page.setViewportSize({ width: viewport.width, height: Math.round(viewport.height * 0.6) });
      await untilStill(page);
      await box(page).press('End');
      await box(page).press('Backspace');
      await box(page).pressSequentially('z');
      await expect(box(page)).toHaveValue('xyz');
      await page.setViewportSize(viewport);
      await untilStill(page);

      await expect.poll(() => rectOf(hook(page, 'filters-apply')), '«Apply» back where it was before the keyboard').toEqual(atRest);
      expect(await coveredFields(page), 'boxes under the footer').toEqual([]);
      expect(await applyTakesTheTap(page), 'a finger on «Apply» lands on it').toBe(true);
      await capture(page, `${KEY}-keyboard-closed-${viewport.width}x${viewport.height}`);

      await hook(page, 'filters-apply').tap();
      await expect(hook(page, 'filters-panel'), '«Apply» closes the panel').toBeHidden();
      await expect(hook(page, 'filters-toggle'), 'the amount applied is still refused').toHaveAttribute('data-invalid', 'true');
    });
  });
}
