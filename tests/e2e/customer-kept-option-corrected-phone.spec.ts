// Customers in Chrome, in Spanish, on the real stack and at three sizes:
//   - CUSTOMER-F04, BASE-F145 (hub#4725): «Talla» loses its option «M» after a card was saved with it; the card still
//     shows «M», its list offers it beside today's options, and a note saves without touching it;
//   - CUSTOMER-F18, CUSTOMER-F25 (hub#4752): in the quick add of the till and of «Add appointment», a phone that is
//     another card's asks about her; correcting the phone takes the question away, and «Create and assign» asks again
//     about whoever has the new one, so no second card of the same person is made in silence.
// flow: CUSTOMER-F04 BASE-F145 CUSTOMER-F18 CUSTOMER-F25
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import { cardOf, cleanUp, createCard, e2eName, FLOW_VIEWPORTS, inputOf, spanishMobile } from './customer-helpers';
import { openTillCart, tillReady } from './sale-helpers';

const NEEDED = ['customer', 'sale', 'appointment'];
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
  const size = await api<{ id: string }>(context, A, 'POST', '/custom-fields', { entity: 'customer.customer', name: e2eName('Talla'), field_type: 'select', options: ['S', 'M', 'L'] });
  expect(size.status, 'create «Talla»').toBe(201);
  const card = await createCard(context, { name: e2eName('F04 Rosa') });
  expect((await api(context, A, 'POST', '/customer/customers/update', { id: card.id, field_values: [{ field_id: size.data.id, value: 'M' }] })).status).toBe(200);
  expect((await api(context, A, 'POST', '/custom-fields/update', { id: size.data.id, options: ['S', 'L'] })).status, 'take «M» out').toBe(200);

  await page.goto(`/customer/customers/${card.id}`);
  await expect(shown(page).locator('[data-testid=customer-facts]')).toBeVisible();
  await shown(page).locator('[data-testid=customer-detail-edit]').click();
  const form = shown(page).locator('[data-testid=customer-edit-form]');
  const select = form.locator(`ion-select[data-testid="customer-form-field_values.${size.data.id}"]`);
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

/** Two cards with a phone each: whoever the quick add types first and whoever it should have been. */
async function twoCards(context: BrowserContext) {
  const [rosaPhone, martaPhone] = [spanishMobile(), spanishMobile()];
  const rosa = await createCard(context, { name: e2eName('Rosa Vidal'), phone: rosaPhone });
  const marta = await createCard(context, { name: e2eName('Marta Solís'), phone: martaPhone });
  return { rosa, marta, rosaPhone, martaPhone };
}

/** The quick add of the search open in `scope`, asked about Rosa, then the phone corrected to Marta's: the question
 *  goes and «Create and assign» asks about Marta; «Use» her card assigns it. */
async function correctThePhone(page: Page, scope: Locator, context: BrowserContext, key: string): Promise<void> {
  const { rosa, marta, rosaPhone, martaPhone } = await twoCards(context);
  await scope.locator('[data-testid=customer-search-trigger]').click();
  const modal = page.locator('ion-modal[data-testid=customer-search-modal]');
  await modal.locator('[data-testid=customer-picker-search] input').fill(e2eName('Marta Solis Nueva'));
  await modal.locator('[data-testid=customer-search-quick-add]').click();
  await inputOf(modal, 'customer-search-quick-phone').fill(rosaPhone);
  await modal.locator('[data-testid=customer-search-quick-submit]').click();
  const taken = modal.locator('[data-testid=customer-search-phone-taken]');
  await expect(taken).toContainText(rosa.name);

  await inputOf(modal, 'customer-search-quick-phone').fill(martaPhone);
  await expect(taken).toBeHidden();
  const submit = modal.locator('[data-testid=customer-search-quick-submit]');
  await expect(submit).toHaveText('Crear y asignar');
  for (const vp of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(submit).toBeInViewport();
    await capture(page, `${key}-phone-corrected-${vp.label}`);
  }
  await submit.click();
  await expect(taken).toContainText(marta.name);
  await expect(taken.locator(`[data-testid=customer-search-use-${marta.id}]`)).toBeVisible();
  await capture(page, `${key}-new-phone-asked-1440`);
  await taken.locator(`[data-testid=customer-search-use-${marta.id}]`).click();
  await expect(modal).toBeHidden();
  const same = await api<{ rows: unknown[] }>(context, A, 'GET', `/customer/customers/by_phone?phone=${martaPhone}`);
  expect(same.data.rows, 'no second card with her phone').toHaveLength(1);
}

test('CUSTOMER-F18: on the till, a corrected phone is asked about again (hub#4752)', async ({ browser }) => {
  const [context, page] = await inSpanish(browser, '/sale/pos');
  await page.setViewportSize({ width: 1440, height: 900 });
  await tillReady(page);
  await openTillCart(page);
  await correctThePhone(page, shown(page), context, 'CUSTOMER-F18');
  await context.close();
});

test('CUSTOMER-F25: in «Add appointment», a corrected phone is asked about again (hub#4752)', async ({ browser }) => {
  const [context, page] = await inSpanish(browser, '/appointment/agenda');
  await page.setViewportSize({ width: 1440, height: 900 });
  await shown(page).locator('[data-testid=appointment-list-add]').click();
  const form = page.locator('ion-modal[data-testid=appointment-form]');
  await expect(form).toBeVisible();
  await correctThePhone(page, form, context, 'CUSTOMER-F25');
  await context.close();
});
