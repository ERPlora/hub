// The review of an expense: once it is confirmed it no longer says why its reading failed nor offers «Volver a leer»
// (EXPENSE-F17, EXPENSE-F08), and whoever only sees the expenses reads the reason with nothing to do about it; the VAT
// the form works out takes its reason away (EXPENSE-F04); once «Es otra factura» confirms it, neither it nor the invoice it looked like keeps the
// «Posible duplicado» mark (EXPENSE-F05); and its buttons below keep their room from the window's edges (EXPENSE-F04).
import { type Browser, type BrowserContext, expect, type Page, test, type ViewportSize } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { settled } from './still';

const RUN = Date.now();
const KEYS = { failed: `failed-${RUN}`, earlier: `earlier-${RUN}`, again: `again-${RUN}`, edges: `edges-${RUN}`, looked: `looked-${RUN}`, worked: `worked-${RUN}` };
const SUPPLIER = `Publicidad Local ${RUN}`;
const NOT_ANSWERED = 'El asistente no contestó';
const DUPLICATE = 'Posible duplicado';
/** The least room, in pixels, a button below keeps from the window's right and bottom edges. */
const ROOM = 8;
/** A screen's first load: its live query may wait its turn on a busy business. */
const LOADS = { timeout: 30_000 };

appsOnForTheFile(['invoice', 'expense']);
// Each test signs in and captures its screen at the three sizes.
test.describe.configure({ timeout: 300_000 });

/** An invoice of 100 € at 21 % from `supplier`, written straight in the database with its reading's `failure`; a
 *  confirmed one takes the next number of 1990's register. Returns its id. */
function invoice(key: string, status: 'to_review' | 'confirmed', supplier: string, failure = ''): string {
  const registry = status === 'confirmed'
    ? '1990, (select coalesce(max(registry_number), 6) + 1 from expense_expense where registry_year = 1990), now()'
    : 'null, null, null';
  const id = psql(
    'insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total, ' +
      'withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure, ' +
      'reading_attempts, registry_year, registry_number, confirmed_at, created_at, updated_at) values ' +
      `(gen_random_uuid(), 'invoice', '${status}', '${supplier}', '', 'PL-339', '2026-12-01', 12100, 0, 'other', false, ` +
      `'e2e/${key}.pdf', '${key}.pdf', 'application/pdf', 100, md5('${key}a') || md5('${key}b'), '${failure}', 1, ` +
      `${registry}, now(), now()) returning id`,
  )
    .trim()
    .split('\n')[0];
  psql(`insert into expense_expensetaxline (id, expense_id, base, rate, tax, position) values (gen_random_uuid(), '${id}', 10000, 21, 2100, 0)`);
  return id;
}

test.afterAll(() => {
  const files = Object.values(KEYS).map((key) => `'e2e/${key}.pdf'`).join(', ');
  psql(`delete from expense_expensetaxline where expense_id in (select id from expense_expense where file_key in (${files}))`);
  forgetExpenses(Object.values(KEYS));
});

/** The owner of `a` (or its `role`) in Spanish on the review of `id`, at `size`, signed in without the trip through the SaaS, once
 *  `ready` shows. The first screen after the apps are turned on can find the business still busy and stay blank: then it
 *  is opened once more. */
async function reviewOf(browser: Browser, size: ViewportSize, id: string, ready: string, role: 'OWNER' | 'ACCOUNTANT' = 'OWNER'): Promise<{ context: BrowserContext; page: Page }> {
  const { context, page } = await localOwner(browser, size, { language: 'es', role });
  const path = `/expense/expenses/${id}`;
  await openWhenFree(page, path);
  const opened = await shown(page).getByTestId(ready).waitFor(LOADS).then(() => true, () => false);
  if (!opened) await openWhenFree(page, path);
  await expect(shown(page).getByTestId(ready)).toBeVisible(LOADS);
  return { context, page };
}

async function atEachSize(page: Page, name: string, check: () => Promise<void>): Promise<void> {
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await settled(page);
    await check();
    expect(await horizontalOverflow(page), `${name} ${size.width}`).toBe(0);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
}

test('EXPENSE-F17: a confirmed expense whose reading failed shows neither the reason nor «Volver a leer»', async ({ browser }) => {
  const id = invoice(KEYS.failed, 'confirmed', `Sin lectura ${RUN}`, 'unavailable');
  const { context, page } = await reviewOf(browser, FLEET_SIZES[0], id, 'expense-readonly');
  const saysNothing = async () => {
    await expect(shown(page).getByText(NOT_ANSWERED)).toHaveCount(0);
    await expect(shown(page).getByTestId('expense-read-again')).toHaveCount(0);
  };
  await atEachSize(page, 'expense-review-confirmed', saysNothing);

  // On the phone the bar folds «Editar» into its «⋮» menu: it is tapped on the desk.
  await page.setViewportSize(FLEET_SIZES[0]);
  await shown(page).getByTestId('expense-edit').click();
  await expect(shown(page).getByTestId('expense-form')).toBeVisible();
  await saysNothing();
  await saveSessionForTheSweep(context);
  await context.close();
});

test('EXPENSE-F17: the accountant reads why it was not read, with neither «Volver a leer» nor «Puedes rellenarlo a mano»', async ({ browser }) => {
  const id = invoice(KEYS.looked, 'to_review', `Solo mirar ${RUN}`, 'unavailable');
  const { context, page } = await reviewOf(browser, FLEET_SIZES[0], id, 'expense-readonly', 'ACCOUNTANT');
  await atEachSize(page, 'expense-review-accountant', async () => {
    await expect(shown(page).getByText(NOT_ANSWERED)).toBeVisible();
    await expect(shown(page).getByTestId('expense-read-again')).toHaveCount(0);
    await expect(shown(page).getByText(/a mano/)).toHaveCount(0);
  });
  await context.close();
});

test('EXPENSE-F04: the VAT and the total the form works out lose the reason «Confirmar» gave them', async ({ browser }) => {
  const id = invoice(KEYS.worked, 'to_review', `Cuota ${RUN}`);
  const { context, page } = await reviewOf(browser, FLEET_SIZES[0], id, 'expense-confirm');
  const field = (name: string) => shown(page).locator(`ion-input[data-testid="${name}"], [data-testid="${name}"] ion-input`).first();
  await page.route('**/api/expense/expenses/confirm', async (route) => {
    const reason = ['Revisa este importe.'];
    await route.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'invalid_input', message: 'Revisa los datos marcados.', fields: { 'vat_breakdown.0.tax': reason, total: reason } } }),
    });
  });
  await shown(page).getByTestId('expense-confirm').click();
  for (const name of ['expense-vat-tax-0', 'expense-form-total']) await expect(field(name)).toHaveClass(/ion-invalid/);
  await field('expense-vat-base-0').locator('input').fill('200');
  await expect(field('expense-vat-tax-0').locator('input')).toHaveValue('42,00');
  for (const name of ['expense-vat-tax-0', 'expense-form-total']) await expect(field(name)).not.toHaveClass(/ion-invalid/);
  await context.close();
});

test('EXPENSE-F05: after «Es otra factura» neither invoice keeps the «Posible duplicado» mark', async ({ browser }) => {
  const earlier = invoice(KEYS.earlier, 'confirmed', SUPPLIER);
  const again = invoice(KEYS.again, 'to_review', SUPPLIER);
  const { context, page } = await reviewOf(browser, FLEET_SIZES[2], again, 'expense-confirm');
  await expect(shown(page).getByText(DUPLICATE)).toBeVisible();
  await shown(page).getByTestId('expense-confirm').click();
  const question = page.locator('.ep-confirm-dialog').last();
  await expect(question).toContainText('¿Es otra factura distinta?');
  await question.getByRole('button', { name: 'Es otra factura' }).click();
  await expect.poll(() => psql(`select status from expense_expense where id = '${again}'`).trim(), LOADS).toBe('confirmed');

  // The desk's list shows each row's status, and with it the mark; the phone's hides that column.
  await page.setViewportSize(FLEET_SIZES[0]);
  await openWhenFree(page, '/expense/expenses?period=all');
  await testid(page, 'expense-table-search').locator('input').fill(SUPPLIER);
  await expect(shown(page).getByRole('rowheader', { name: SUPPLIER })).toHaveCount(2, LOADS);
  await expect(shown(page).getByRole('table').getByText('Confirmado')).toHaveCount(2);
  await atEachSize(page, 'expense-other-invoice-list', async () => {
    await expect(shown(page).getByRole('table')).not.toContainText(DUPLICATE);
  });

  await openWhenFree(page, `/expense/expenses/${earlier}`);
  await expect(shown(page).getByTestId('expense-readonly')).toBeVisible(LOADS);
  await atEachSize(page, 'expense-other-invoice-review', async () => {
    await expect(shown(page).getByText(DUPLICATE)).toHaveCount(0);
  });
  await context.close();
});

test('EXPENSE-F04: «Confirmar» and the other buttons below keep their room from the edges of the window', async ({ browser }) => {
  const id = invoice(KEYS.edges, 'to_review', `Bordes ${RUN}`);
  const { context, page } = await reviewOf(browser, FLEET_SIZES[0], id, 'expense-confirm');
  await atEachSize(page, 'expense-review-actions', async () => {
    const window = page.viewportSize();
    const confirm = await shown(page).getByTestId('expense-confirm').boundingBox();
    const discard = await shown(page).getByTestId('expense-discard').boundingBox();
    expect(window && confirm && discard).toBeTruthy();
    if (!window || !confirm || !discard) return;
    expect(window.width - (confirm.x + confirm.width), `right of «Confirmar» at ${window.width}`).toBeGreaterThanOrEqual(ROOM);
    expect(window.height - (confirm.y + confirm.height), `below «Confirmar» at ${window.width}`).toBeGreaterThanOrEqual(ROOM);
    expect(window.height - (discard.y + discard.height), `below «Descartar» at ${window.width}`).toBeGreaterThanOrEqual(ROOM);
  });
  await context.close();
});
