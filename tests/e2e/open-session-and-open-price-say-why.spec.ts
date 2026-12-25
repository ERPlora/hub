// flow: CASH_REGISTER-F03, SALE-F09 — hub#4129: a button is never grey without a word. «Open session» with a session
// already open can be pressed and says why in a notice, without opening its window; «Open price» with an amount and no
// section says «Choose the section» on its button and, pressed, rings the sections and brings them into view. Each is
// captured at the three sizes, the button pressed again at each. The section «e2e Off <run>», the sale lines and the
// cash session a run makes are deleted after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { rowOf } from './cash-register-flows-helpers';
import { forgetSessions, freshSession, openSessionHeard } from './cash-session-helpers';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanSales, linesOf, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const SECTION = `e2e Off ${stamp()}`;
const ALREADY_OPEN = 'There is already an open cash session. Close it before opening another one.';
const opened = new Set<string>();
let sectionId = '';

test.afterAll(() => {
  try {
    cleanSales();
    if (sectionId) psql(`delete from sale_department where id = '${sectionId}'`);
  } finally {
    forgetSessions(opened);
  }
});

/** At each of the three sizes, `press` and then `seen` in sight, captured as `<name>-<W>x<H>`; then back at the desk. */
async function atEachSize(page: Page, name: string, press: () => Promise<void>, seen: Locator): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await press();
    await expect(seen).toBeInViewport();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('CASH_REGISTER-F03: «Open session» with a session open says why, and opens no window', async ({ page, context }) => {
  await login(page, A, '/cash_register/sessions');
  await saveSessionForTheSweep(context);
  const session = await freshSession(context, opened);
  await page.reload();
  // The page knows a session is open once it lists it: pressed before, it would still offer the window.
  await expect(rowOf(page, session)).toContainText('Open');
  const button = shown(page).locator('[data-testid=cash-register-new-session]');
  // Heard unavailable, but not off: it still takes the tap that says why.
  await expect(openSessionHeard(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(openSessionHeard(page)).not.toHaveAttribute('disabled');
  const said = toastSaying(page, ALREADY_OPEN);
  await atEachSize(page, 'cash-register-open-session-already-open', () => button.click(), said);
  await expect(page.locator('[data-testid=cash-register-open]')).toBeHidden();
});

test('SALE-F09: «Open price» without a section says so and rings the sections; with one it adds the line', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  const section = await api<{ id: string }>(context, A, 'POST', '/sale/departments', { name: SECTION, tax_category_key: 'product.super_reduced' });
  expect(section.status, 'the section').toBe(201);
  sectionId = section.data.id;
  await page.reload();
  await tillReady(page);
  await shown(page).locator('[data-testid=pos-open-price-tile]').click();
  await page.locator('[data-testid=pos-key-5]:visible').click();
  const add = page.locator('[data-testid=pos-open-price-add]:visible');
  await expect(add).toHaveText('Choose the section');
  // Heard unavailable, but not off: it still takes the tap that points at the sections.
  await expect(add.locator('button')).toHaveAttribute('aria-disabled', 'true');
  await expect(add.locator('button')).not.toHaveAttribute('disabled');
  const sections = page.locator('[data-testid=pos-departments]:visible');
  await atEachSize(page, 'sale-open-price-choose-section', () => add.click(), sections);
  await expect(sections).toHaveAttribute('data-pointed', 'true');
  await page.locator(`[data-testid=pos-department-${sectionId}]:visible`).click();
  await expect(sections).not.toHaveAttribute('data-pointed', 'true');
  await expect(add).toHaveText(/^Add €5\.00$/);
  await add.click();
  await expect(linesOf(page, { name: SECTION })).toContainText('5.00');
});
