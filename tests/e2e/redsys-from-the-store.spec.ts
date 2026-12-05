// Redsys from the store to its first payment, in Spanish: a restaurant signed up on erplora.com with its template,
// which leaves Redsys off, finds it in «Añadir apps», turns it on, reads its help and saves the test terminal Redsys
// publishes with paying from the table on. A customer without a session pays their table's check from its QR on
// Redsys's test page (answered here: nothing leaves for the Internet), Redsys's signed notice charges the check, and the
// payment shows paid in Redsys › Pagos online. The business is the run's own.
// flow: BASE-F18 REDSYS-F01 REDSYS-F02 REDSYS-F03 REDSYS-F04 REDSYS-F05 REDSYS-F08
import { expect, type Locator, type Page, test } from '@playwright/test';

import { flipApp } from './apps-switch-helpers';
import { api, APP_SET_UP_MS, appRow, login, shown, testid } from './helpers';
import { paidNotice, sentToRedsys, standInForRedsys, TEST_KEY, TEST_MERCHANT } from './redsys-payments';
import { businessOnSaas, type SaasOwner, signUpOnSaas } from './saas-owner';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
import { STACK } from './stack';
import { dismissToasts, toastSaying } from './toast-helpers';
import { menuApps } from './topbar';

/** A drink of the restaurant's template: it goes into a check without choosing anything. */
const DRINK = 'Agua mineral';

test.use({ actionTimeout: 30_000 });
test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let origin = '';
let slug = '';
let drink = '';

async function ok<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const answer = await api<T>(owner.context, origin, method, path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBeLessThan(300);
  return answer.data;
}

async function stateOf(app: string): Promise<string | undefined> {
  return (await ok<{ apps: { id: string; state: string }[] }>('GET', '/apps')).apps.find((row) => row.id === app)?.state;
}

const settingsField = (page: Page, name: string): Locator => shown(page).locator(`[data-testid=redsys-settings-${name}]`);

/** A table of the template with its QR and an open check with the drink: the QR's code. */
async function tableWithACheck(): Promise<string> {
  const tables = await ok<{ rows: { table_id: string }[] }>('GET', '/online_order/qr_codes?limit=1');
  const tableId = tables.rows[0].table_id;
  const { code } = await ok<{ code: string }>('POST', '/online_order/qr_codes/regenerate', { id: tableId });
  const seated = await ok<{ order_id: string }>('POST', '/table/sessions/open', { table_id: tableId });
  await ok('POST', '/sale/orders/add_line', { order_id: seated.order_id, product_id: drink, quantity: '1' });
  return code;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  owner = await signUpOnSaas(browser, 'redsys-store');
  const business = await businessOnSaas(owner, { name: `Bar Lola ${Date.now().toString(36)}`, country: 'ES' });
  slug = business.slug;
  origin = STACK.hub(slug);
  await login(owner.page, origin, '/', owner.credentials);
  await owner.context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(origin).hostname, path: '/' }]);
  await ok('POST', '/settings/data/blueprints/import', { template: 'restaurant.es' });
  await expect.poll(() => stateOf('table'), { timeout: APP_SET_UP_MS }).toBe('on');
  const listed = await ok<{ rows: { id: string; name: string }[] }>('GET', '/inventory/products?limit=100&offset=0');
  drink = listed.rows.find((row) => row.name.startsWith(DRINK))?.id ?? '';
  expect(drink, listed.rows.map((row) => row.name).join(', ')).not.toBe('');
});

test.afterAll(async () => {
  await owner?.context.close();
});

test('BASE-F18, REDSYS-F01, F02: a restaurant finds Redsys in «Añadir apps», turns it on and saves its test terminal', async () => {
  const { page } = owner;
  expect(await stateOf('redsys')).toBe('off');
  // The template's apps fill Free's limit: the business makes room for Redsys and for Online orders, whose table page
  // is where its customers pay.
  await ok('POST', '/apps/disable', { app: 'task' });
  await ok('POST', '/apps/disable', { app: 'website' });
  await ok('POST', '/apps/enable', { app: 'online_order' });
  await expect.poll(() => stateOf('online_order'), { timeout: APP_SET_UP_MS }).toBe('on');

  await page.goto(`${origin}/apps#all`);
  await testid(page, 'apps-search').locator('input').fill('Redsys');
  const row = appRow(page, 'redsys');
  await expect(row.locator('[data-testid="apps-state"]')).toHaveText('Desactivada');
  await capturedAtEachSize(page, 'REDSYS-STORE-APPS', 'apps-row');
  await flipApp(page, 'redsys');
  await expect(toastSaying(page, 'Redsys está activada.')).toBeVisible({ timeout: APP_SET_UP_MS });
  await expect(row.locator('[data-testid="apps-state"]')).toHaveText('Activa');
  await expect.poll(() => menuApps(page)).toContain('Redsys');

  await page.goto(`${origin}/redsys/settings`);
  await settingsField(page, 'merchant_code').locator('input').fill(TEST_MERCHANT.merchant_code);
  await settingsField(page, 'terminal').locator('input').fill(TEST_MERCHANT.terminal);
  await settingsField(page, 'key').locator('input').fill(TEST_KEY);
  await settingsField(page, 'table_payments').click();
  await settingsField(page, 'save').click();
  await expect(settingsField(page, 'saved')).toContainText('Ajustes guardados.');
  await expect(settingsField(page, 'key').locator('input')).toHaveAttribute('placeholder', 'Guardada');
  expect(await ok<{ ready: boolean; table_payments: boolean }>('GET', '/redsys/settings')).toMatchObject({
    ready: true,
    table_payments: true,
  });

  await dismissToasts(page);
  await page.getByTestId('help-button').click();
  const help = page.locator('[data-testid="help-content"]');
  await expect(help).toContainText('Redsys deja que el cliente sentado a la mesa pague su cuenta');
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await capturedFitting(page, `REDSYS-STORE-HELP-${label}`, label);
  }
  await page.getByTestId('help-close').click();
});

test('REDSYS-F03, F04, F05, F08: a customer pays their table’s check from its QR and it shows paid in Pagos online', async ({
  browser,
  playwright,
}) => {
  const code = await tableWithACheck();
  const customer = await browser.newContext({ locale: 'es-ES', viewport: THREE_SIZES[0] });
  const phone = await customer.newPage();
  const redsys = await playwright.request.newContext();
  try {
    const { leftFor, posted } = await standInForRedsys(customer);
    const back = `${origin}/p/${slug}/order/${code}`;
    await phone.goto(back);
    const view = shown(phone).locator('[data-testid=oo-check-view]');
    await expect(view).toHaveText(/^Ver la cuenta · \d+,\d\d\s€$/);
    await view.click();
    await phone.locator('[data-testid=oo-check-sheet-submit]').last().click();
    await phone.waitForURL('https://sis-t.redsys.es:25443/sis/realizarPago', { timeout: 15_000 });
    expect(posted).toHaveLength(1);
    const sent = sentToRedsys(posted[0]);
    expect(sent).toMatchObject({ Ds_Merchant_MerchantCode: TEST_MERCHANT.merchant_code, Ds_Merchant_UrlOK: back });

    const told = await redsys.post(`${origin}/p/${slug}/notify/redsys.payment.notify`, { form: paidNotice(sent) });
    expect([told.status(), (await told.json()).status]).toEqual([200, 'paid']);
    await phone.goto(back);
    await expect(shown(phone).locator('[data-testid=oo-payment]')).toContainText('Pago confirmado');
    expect(leftFor).toEqual([]);

    const { page } = owner;
    await page.goto(`${origin}/redsys/payments`);
    // The run's business has this one payment.
    const paid = shown(page).locator('[data-testid=redsys-payments-row]');
    await expect(paid).toHaveCount(1);
    await expect(paid).toContainText('Pagado');
    await capturedAtEachSize(page, 'REDSYS-STORE-PAYMENTS', 'redsys-payments-row');
  } finally {
    await redsys.dispose();
    await customer.close();
  }
});
