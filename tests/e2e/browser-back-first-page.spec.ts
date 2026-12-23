// flow: BASE-F05, ONLINE_ORDER-F04, ONLINE_ORDER-F06, ONLINE_ORDER-F19, SALE-F01, CHAT-F20 — the browser's Back (Chrome's
// on a phone) with something open on top of the first page the visit opens: a table's page from its QR, the till from a
// bookmark, the business's website. Nothing of the Hub is behind it in the history, so that Back used to leave the page
// with the sheet open, and the customer lost the order not sent yet (hub#4096). Each press closes what is on top and the
// page stays as it was; with nothing open, one press leaves, as always.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { browserBack } from './browser-back-helpers';
import { capture } from './captures';
import { customerBrowser, websiteChatSpec } from './chat-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { addDishAndOpenTheOrder, atEachSize, endPhoneRun, newTableCode, type PhoneRun, runTable, startPhoneRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { openTillCart, stamp } from './sale-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { forgetWebsiteAnswer } from './website-helpers';

const RUN = stamp();
const DISH = `e2e Caña ${RUN}`;
const PHONE = { width: 390, height: 844 };
/** The page the visit comes from, no page of the Hub: a press that leaves the Hub lands on it. */
const BEFORE = 'about:blank';

/** `address` opened as a QR, a bookmark or a link of another site opens it: the first page of the Hub in the history. */
async function firstPage(page: Page, address: string): Promise<void> {
  await page.goto(BEFORE);
  await page.goto(address);
}

/** One press closes `sheet` and the page stays on `address`. */
async function backCloses(page: Page, sheet: Locator, address: string): Promise<void> {
  await expect(sheet).toBeVisible();
  await untilStill(page);
  await browserBack(page);
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(address);
  await untilStill(page);
}

async function backLeaves(page: Page): Promise<void> {
  await browserBack(page);
  await expect(page).toHaveURL(BEFORE);
}

test.describe('the table’s page', () => {
  let started: PhoneRun;

  test.beforeAll(async ({ browser }) => {
    started = await startPhoneRun(browser, `e2e Back ${RUN}`, { name: DISH, sku: `E2E-BACK-${RUN}`, price: 250 });
  });
  test.afterAll(async () => endPhoneRun(started));

  test('Back closes the dish, the order and the check, one per press, and the order not sent is still there', async () => {
    const { owner, phone, run } = started;
    await phone.setViewportSize(PHONE);
    const tableId = await runTable(started, RUN);
    const address = `${A}/p/a/order/${await newTableCode(owner, tableId)}`;
    const seated = await api<{ order_id: string }>(owner, A, 'POST', '/table/sessions/open', { table_id: tableId });
    const line = { order_id: seated.data.order_id, product_id: run.productId, quantity: '1' };
    expect((await api(owner, A, 'POST', '/sale/orders/add_line', line)).status).toBe(200);

    await firstPage(phone, address);
    await shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`).click();
    await backCloses(phone, phone.locator('[data-testid=oo-dish-about]'), address);

    const order = await addDishAndOpenTheOrder(phone, run.productId);
    await expect(order).toContainText(DISH);
    await backCloses(phone, phone.locator('[data-testid=oo-order-lines]'), address);
    const view = phone.locator('[data-testid=oo-order-view]');
    await atEachSize(phone, 'HUB-4096-ORDER-KEPT', () => expect(view).toBeVisible());
    await phone.setViewportSize(PHONE);

    await shown(phone).locator('[data-testid=oo-check-view]').click();
    await backCloses(phone, phone.locator('[data-testid=oo-check-lines]'), address);

    await view.click();
    await expect(phone.locator('[data-testid=oo-order-lines]')).toContainText(DISH);
    await backCloses(phone, phone.locator('[data-testid=oo-order-lines]'), address);
    await backLeaves(phone);
  });

  test('after cancelling an order, Back closes the order it went back to and keeps what it had', async () => {
    const { owner, phone, run } = started;
    await phone.setViewportSize(PHONE);
    const tableId = await runTable(started, `${RUN}B`);
    const address = `${A}/p/a/order/${await newTableCode(owner, tableId)}`;
    await firstPage(phone, address);
    const order = await addDishAndOpenTheOrder(phone, run.productId);
    await order.locator('[data-testid=oo-order-sheet-submit]').click();
    const sent = shown(phone).locator('[data-testid^=oo-sent-order-]');
    await expect(sent).toHaveAttribute('data-status', 'pending');

    const cancel = sent.getByRole('button', { name: 'Cancel order' });
    const confirm = phone.locator('.ep-confirm-dialog').last();
    await cancel.click();
    await backCloses(phone, confirm, address);
    await expect(sent).toHaveAttribute('data-status', 'pending');

    await cancel.click();
    await confirm.getByRole('button', { name: 'Cancel order' }).click();
    await expect(sent).toHaveAttribute('data-status', 'cancelled');
    await backCloses(phone, phone.locator('[data-testid=oo-order-lines]'), address);
    await expect(phone.locator('[data-testid=oo-order-view]')).toBeVisible();
    await backLeaves(phone);
  });
});

test.describe('the till opened from a bookmark', () => {
  appsOnForTheFile(['sale', 'staff']);
  test.use({ viewport: PHONE, hasTouch: true });

  const TILL = `${A}/sale/pos`;
  const till = (page: Page) => shown(page).locator('[data-testid=pos-till]');

  test('Back closes the product search and the check drawer, then leaves', async ({ page }) => {
    await login(page, A);
    await firstPage(page, TILL);
    await shown(page).locator('[data-testid=pos-search-trigger]').click();
    await backCloses(page, page.locator('[data-testid=pos-search]'), TILL);
    await openTillCart(page);
    await untilStill(page);

    await browserBack(page);
    await expect(till(page)).not.toHaveClass(/pos-till--cart-open/);
    await expect(page).toHaveURL(TILL);
    await capture(page, 'HUB-4096-TILL-390');
    await backLeaves(page);
  });

  test('Back closes the side menu, and a window closed by its own button leaves nothing to undo on the way to another screen', async ({ page }) => {
    await login(page, A);
    await firstPage(page, `${A}/staff/members`);
    const menu = page.locator('ion-menu.dash-menu');
    await shown(page).locator('ion-menu-button').click();
    await expect(menu).toHaveClass(/show-menu/);
    await untilStill(page);
    await browserBack(page);
    await expect(menu).not.toHaveClass(/show-menu/);
    await expect(page).toHaveURL(`${A}/staff/members`);

    // To another screen and back: the list is one press away, and the next one leaves.
    await shown(page).locator('ion-menu-button').click();
    await page.locator('[data-testid=nav-home]').click();
    await expect(page).toHaveURL(`${A}/`);
    await untilStill(page);
    await browserBack(page);
    await expect(page).toHaveURL(`${A}/staff/members`);
    await expect(shown(page).locator('[data-testid=staff-members-filters-toggle], .data-table').first()).toBeVisible();
    await backLeaves(page);
  });
});

test.describe('the website', () => {
  websiteChatSpec({ open: true, website_button: true });

  test('Back closes the chat’s window, then leaves; closed by its own button, one press leaves', async ({ browser }) => {
    forgetWebsiteAnswer('chat');
    const { context, page } = await customerBrowser(browser, PHONE);
    try {
      const chat = page.locator('#ws-chat-window');
      const open = async () => {
        await page.locator('button[data-ep-chat]').click();
        await expect(chat).toHaveClass(/\bshow\b/);
        await expect(page.frameLocator('#ws-chat-window iframe').getByTestId('chat-door-close')).toBeVisible();
      };
      await firstPage(page, `${A}/`);
      await open();
      await backCloses(page, chat, `${A}/`);
      await capture(page, 'HUB-4096-WEBSITE-390');
      await open();
      await page.frameLocator('#ws-chat-window iframe').getByTestId('chat-door-close').click();
      await expect(chat).toBeHidden();
      await untilStill(page);
      await backLeaves(page);
    } finally {
      await context.close();
    }
  });
});
