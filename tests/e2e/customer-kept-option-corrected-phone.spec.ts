// Customers in Chrome, in Spanish, on the real stack and at three sizes:
//   - CUSTOMER-F04, CUSTOMER-F29 (hub#4725): «Talla» loses its option «M» after a card was saved with it; the card still
//     shows «M», its list offers it beside today's options, and a note saves without touching it.
// flow: CUSTOMER-F04 CUSTOMER-F29
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import { cardOf, cleanUp, createCard, e2eName, FLOW_VIEWPORTS } from './customer-helpers';

const NEEDED = ['customer'];
const turnedOn: string[] = [];

/** The owner of `a`, signed in with the app in Spanish from the next page loaded. */
async function inSpanish(browser: import('@playwright/test').Browser, path: string): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  const page = await context.newPage();
  await login(page, A, path);
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
  return [context, page];
}

test.beforeAll(async ({ browser }) => {
  const [context] = await inSpanish(browser, '/');
  await turnOnMissing(context, A, NEEDED, turnedOn);
  // The owner's Spanish session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanUp();
  const [context] = await inSpanish(browser, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('CUSTOMER-F04: a card keeps the option taken out of its select, shows it and saves the rest (hub#4725)', async ({ browser }) => {
  const [context, page] = await inSpanish(browser, '/customer/customers');
  const size = await api<{ id: string }>(context, A, 'POST', '/customer/fields', { name: e2eName('Talla'), field_type: 'select', options: ['S', 'M', 'L'] });
  expect(size.status, 'create «Talla»').toBe(201);
  const card = await createCard(context, { name: e2eName('F04 Rosa') });
  expect((await api(context, A, 'POST', '/customer/customers/update', { id: card.id, field_values: [{ field_id: size.data.id, value: 'M' }] })).status).toBe(200);
  expect((await api(context, A, 'POST', '/customer/fields/update', { id: size.data.id, options: ['S', 'L'] })).status, 'take «M» out').toBe(200);

  await page.goto(`/customer/customers/${card.id}`);
  await expect(shown(page).locator('[data-testid=customer-facts]')).toBeVisible();
  await shown(page).locator('[data-testid=customer-detail-edit]').click();
  const form = shown(page).locator('[data-testid=customer-edit-form]');
  const select = form.locator(`ion-select[data-testid=customer-form-field-${size.data.id}]`);
  await expect(select.locator('[part=text]')).toHaveText('M');
  for (const vp of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await select.scrollIntoViewIfNeeded();
    await expect(select).toBeInViewport();
    await expect.poll(() => horizontalOverflow(page), `sideways scroll at ${vp.label}`).toBeLessThanOrEqual(1);
    await capture(page, `CUSTOMER-F04-kept-option-${vp.label}`);
  }

  // The list offers today's options and the one the card holds.
  await select.click();
  const popover = page.locator('ion-popover').last();
  await expect(popover).toBeVisible();
  await expect(popover.locator('ion-radio')).toHaveText(['S', 'L', 'M']);
  await capture(page, 'CUSTOMER-F04-kept-option-list-1440');
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();

  await form.locator('[data-testid=customer-form-notes] textarea').fill('Prefiere las mañanas');
  await form.locator('[data-testid=customer-edit-save]').click();
  await expect(toastSaying(page, /Cliente actualizado/)).toBeVisible();
  const saved = (await cardOf(context, card.id)).data as unknown as { notes: string; custom_fields: { field_id: string; value: string }[] };
  expect([saved.notes, saved.custom_fields.find((f) => f.field_id === size.data.id)?.value]).toEqual(['Prefiere las mañanas', 'M']);
  await context.close();
});
