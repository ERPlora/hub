// The orders linked to a customer's card, in Chrome (CUSTOMER-F19, hub#3327): each row says the check as Sales names
// it, an open one by its title and a charged one by its title and the number of its sale, the one to look it up by in
// Sales; never by its id, not even in a tooltip. In Spanish, at the three sizes and on a tablet held sideways.
// flow: CUSTOMER-F19
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp, createCard, e2eName, openCardTab, spanishMobile } from './customer-helpers';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { cleanSales } from './sale-helpers';
import { A } from './stack';

const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1180x820', width: 1180, height: 820 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;
/** An id as the table used to paint it: whole, or its last 8 characters (letters a-f and digits mixed). */
const AN_ID = /[0-9a-f]{8}-[0-9a-f]{4}-|\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{8}\b/;
const stamp = Date.now().toString(36);

test.afterAll(() => {
  cleanSales();
  cleanUp();
});

/** An open check titled `label` with a line of 2.50, linked to the card `customerId` as the till links it. */
async function linkedCheck(context: BrowserContext, label: string, customerId: string): Promise<string> {
  const opened = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label });
  expect(opened.status, JSON.stringify(opened.data)).toBeLessThan(300);
  const line = { order_id: opened.data.id, unit_price: 250, tax_category_key: 'product.generic' };
  const added = await api(context, A, 'POST', '/sale/orders/add_open_line', line);
  expect(added.status, JSON.stringify(added.data)).toBe(200);
  const linked = await api(context, A, 'POST', '/customer/orders/link', { order_id: opened.data.id, customer_id: customerId });
  expect(linked.status, JSON.stringify(linked.data)).toBe(200);
  return opened.data.id;
}

/** What a person reads of the table's rows, opened or not: their text, their tooltips and their spoken labels. */
async function readable(page: Page): Promise<string> {
  return shown(page)
    .locator('[data-testid^=customer-orders-row]')
    .evaluateAll((rows) =>
      rows
        .flatMap((row) => [row, ...row.querySelectorAll('[title], [aria-label]')])
        .flatMap((e) => [e === e.closest('[data-testid^=customer-orders-row]') ? (e.textContent ?? '') : '', e.getAttribute('title') ?? '', e.getAttribute('aria-label') ?? ''])
        .join('\n'),
    );
}

test('CUSTOMER-F19: a linked order says the check as Sales names it, the number of its sale once charged, never its id', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Linked orders'), phone: spanishMobile() });
  const open = `e2e Terraza 2 ${stamp}`;
  const charged = `e2e Mesa ZZA-25 ${stamp}`;
  const chargedId = await linkedCheck(context, charged, card.id);
  const sale = await api<{ number: string }>(context, A, 'POST', '/sale/sales', {
    idempotency_key: `e2e-linked-orders-${stamp}`,
    order_id: chargedId,
    payments: [{ method: 'card' }],
  });
  expect(sale.status, JSON.stringify(sale.data)).toBe(201);
  await linkedCheck(context, open, card.id);

  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`/customer/customers/${card.id}`);
  await openCardTab(page, 'orders');
  const rows = shown(page).locator('[data-testid=customer-orders-row]');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(open);
  await expect(rows.nth(1)).toContainText(`${charged} · ${sale.data.number}`);
  expect(await readable(page)).not.toMatch(AN_ID);

  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await rows.nth(1).scrollIntoViewIfNeeded();
    await expect(rows.nth(1)).toContainText(sale.data.number);
    expect(await readable(page), `${size.label}: no id on the table`).not.toMatch(AN_ID);
    await capture(page, `CUSTOMER-F19-linked-orders-${size.label}`);
  }
  await saveSessionForTheSweep(context);
});
